import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { EMPTY_CONFIG } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { readSharedList } from '../src/presets/inregister.ts';
import { scanInDetail } from '../src/scan.ts';
import type { FindingKind, ScanDetail } from '../src/types.ts';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-feedback-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

function scanApp(files: Readonly<Record<string, string>>, config: ResolvedConfig = EMPTY_CONFIG): ScanDetail {
  return scanInDetail(folderWith(files), [], { config });
}

function of(detail: ScanDetail, kind: FindingKind): string[] {
  return detail.findings.filter(finding => finding.kind === kind).map(finding => finding.what);
}

describe('#98 a vendored release is not app code', () => {
  const page = 'export function A() {\n  return <p style={{ color: "#2447f9" }}>{x}</p>;\n}\n';
  test('vendor/inregister is skipped without any setting', () => {
    const detail = scanApp({ 'src/A.tsx': page, 'vendor/inregister/web/blocks.tsx': page });
    expect(detail.filesRead).toBe(1);
    expect(detail.findings.every(finding => finding.file.startsWith('src/'))).toBe(true);
  });

  test('exclude, the ignore list, keeps any other folder out', () => {
    const detail = scanApp({ 'src/A.tsx': page, 'third-party/B.tsx': page }, { ...EMPTY_CONFIG, exclude: ['third-party'] });
    expect(detail.filesRead).toBe(1);
  });
});

describe('#99 a hand-built heading is reported with no heading block', () => {
  test('the finding is there with nothing to point at', () => {
    const detail = scanApp({ 'A.tsx': 'export function A() {\n  return <h2>{title}</h2>;\n}\n' });
    expect(of(detail, 'hand-rolled-control')).toEqual(['A heading built by hand: <h2>.']);
  });
});

describe('#100 a colour defining a custom property is a token', () => {
  test('--ink: #121114 is not drift, a use of the raw colour is', () => {
    const detail = scanApp({ 'theme.css': ':root {\n  --ink: #121114;\n}\n.a { color: #121114; border: 1px solid #abcdef; }\n' });
    expect(of(detail, 'typed-in-colour')).toEqual(['A colour typed in: #121114.', 'A colour typed in: #abcdef.']);
  });
});

describe('#101 palette classes and short words', () => {
  test('Tailwind palette classes are typed-in colours', () => {
    const detail = scanApp({
      'A.tsx': 'export function A() {\n  return <p className="text-cyan-700 bg-gray-200 bg-black/70 hover:text-white text-sm p-4">{x}</p>;\n}\n',
    });
    expect(of(detail, 'typed-in-colour')).toEqual([
      'A colour chosen with a Tailwind class: text-cyan-700.',
      'A colour chosen with a Tailwind class: bg-gray-200.',
      'A colour chosen with a Tailwind class: bg-black/70.',
      'A colour chosen with a Tailwind class: hover:text-white.',
    ]);
  });

  test('palette classes on a component are found too', () => {
    const detail = scanApp({ 'A.tsx': 'export function A() {\n  return <Panel className="bg-gray-200">{x}</Panel>;\n}\n' });
    expect(of(detail, 'typed-in-colour')).toHaveLength(1);
  });

  test('short labels and alt text are typed-in words', () => {
    const detail = scanApp({
      'A.tsx': 'export function A() {\n  return <nav><Tab label="Challenge" /><span>Present</span><a href="/g">GitHub</a><img src="/a.png" alt="GitHub" /></nav>;\n}\n',
    });
    expect(of(detail, 'typed-in-words')).toEqual([
      'Words typed into the screen: "Challenge".',
      'Words typed into the screen: "Present".',
      'Words typed into the screen: "GitHub".',
      'Words typed into the screen: "GitHub".',
    ]);
  });
});

describe('#102 the scan finds what it needs from --definition alone', () => {
  test('a shared list is built from the definition folder when no generated folder exists', () => {
    const cwd = folderWith({
      'def/inregister.json': JSON.stringify({ name: 'x', registerFrom: ['../reg'] }),
      'def/blocks/button.json': JSON.stringify({ name: 'button', level: 'atom', purpose: 'Starts an action.' }),
      'def/pages/home.json': JSON.stringify({ name: 'home', level: 'page', purpose: 'The home page.' }),
      'reg/card.json': JSON.stringify({ name: 'card', level: 'molecule', purpose: 'A card.' }),
    });
    const list = readSharedList('def', cwd);
    expect(list.map(entry => `${entry.name}:${entry.level}`).sort()).toEqual(['button:atom', 'card:molecule', 'home:page']);
  });

  test('the command line runs with --definition and no generated folder', () => {
    const cwd = folderWith({
      'def/inregister.json': JSON.stringify({ name: 'x' }),
      'def/blocks/button.json': JSON.stringify({ name: 'button', level: 'atom', purpose: 'Starts an action.' }),
      'app/A.tsx': 'export function A() {\n  return <h2>{t}</h2>;\n}\n',
    });
    const done = Bun.spawnSync(['bun', CLI, 'app', '--definition', 'def', '--no-report', '--json'], { cwd, stdout: 'pipe', stderr: 'pipe' });
    expect(done.stderr.toString()).not.toContain('is missing');
    expect(done.exitCode).toBe(0);
  });
});

describe('#103 word key calls are not matching structure', () => {
  const keys = (prefix: string): string => Array.from({ length: 10 }, (_, i) => `{word('${prefix}.${i}')}`).join('');
  const unit = (name: string, prefix: string): string => `export function ${name}() {\n  return <div>${keys(prefix)}</div>;\n}\n`;
  test('two sections that differ only by their keys are not copies', () => {
    const config = { ...EMPTY_CONFIG, copies: { ...EMPTY_CONFIG.copies, minWords: 8 }, words: { ...EMPTY_CONFIG.words, translatedCalls: ['word'] } };
    const detail = scanApp({ 'A.tsx': unit('One', 'plan'), 'B.tsx': unit('Two', 'team') }, config);
    expect(detail.copies).toHaveLength(0);
  });
});
