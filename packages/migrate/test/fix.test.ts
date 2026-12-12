import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { normaliseColour, tokenFor } from '../src/codemods.ts';
import { parseFindings } from '../src/findings.ts';
import { formatDiff, planFixes, verifyCleared, writeFixes } from '../src/fix.ts';
import type { FixOptions } from '../src/fix.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const FIXTURE = join(import.meta.dir, 'fixtures', 'fix');
const SCAN = join(ROOT, 'packages', 'scan', 'src', 'cli.ts');
const CLI = join(ROOT, 'packages', 'migrate', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function copy(): string {
  const folder = mkdtempSync(join(tmpdir(), 'migrate-fix-'));
  made.push(folder);
  cpSync(FIXTURE, folder, { recursive: true });
  return folder;
}
function scan(folder: string) {
  const run = Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']);
  return parseFindings(run.stdout.toString());
}
const read = (folder: string, file: string): string => readFileSync(join(folder, file), 'utf8');

function options(folder: string): FixOptions {
  return {
    project: folder,
    tokens: [join(folder, 'styles', 'tokens.css')],
    words: join(folder, 'words', 'en.json'),
    wordCall: 'word',
    button: { tag: 'Button', importLine: "import { Button } from '@acme/ui';" },
    textField: { tag: 'TextField', importLine: "import { TextField } from '@acme/ui';" },
  };
}

describe('colours', () => {
  test('normalises hex and matches one setting exactly', () => {
    expect(normaliseColour('#FFF')).toBe('#ffffff');
    const tokens = new Map([['--a', '#ffffff'], ['--b', '#112233'], ['--c', '#112233']]);
    expect(tokenFor('#fff', tokens)).toBe('--a');
    expect(tokenFor('#112233', tokens)).toBeUndefined();
    expect(tokenFor('#fffffe', tokens)).toBeUndefined();
  });

  test('an exact match becomes var(); a near miss and a twin stay as they are', () => {
    const folder = copy();
    const result = planFixes(scan(folder), options(folder));
    writeFixes(folder, result);
    expect(read(folder, 'src/Colour.tsx')).toBe(
      [
        "export const Exact = () => <p style={{ color: 'var(--color-action)' }}>x</p>;",
        "export const NearMiss = () => <p style={{ color: '#2447f8' }}>x</p>;",
        "export const Twin = () => <p style={{ color: '#112233' }}>x</p>;",
        '',
      ].join('\n'),
    );
    expect(read(folder, 'styles/page.css')).toBe('.exact {\n  color: var(--color-surface);\n}\n.near {\n  color: #fffffe;\n}\n');
  });

  test('never rewrites a line that sets a setting', () => {
    const folder = copy();
    const before = read(folder, 'styles/tokens.css');
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'styles/tokens.css')).toBe(before);
  });
});

describe('words', () => {
  test('words with exactly one key are used by key; ambiguous or unknown words stay', () => {
    const folder = copy();
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Words.tsx')).toBe(
      [
        'export const Words = () => (',
        '  <div>',
        "    <h3>{word('cta.save')}</h3>",
        '    <h3>Close</h3>',
        '    <h3>Save everything now</h3>',
        `    <textarea placeholder={word('cta.save')} aria-label="field" />`,
        '  </div>',
        ');',
        '',
      ].join('\n'),
    );
  });

  test('a key holding a quote or a backslash leaves the file alone', () => {
    const folder = copy();
    writeFileSync(join(folder, 'words', 'en.json'), JSON.stringify({ "cta.o'brien\\x": 'Save' }));
    const before = read(folder, 'src/Words.tsx');
    const result = planFixes(scan(folder), options(folder));
    expect(result.changes.some(c => c.file === 'src/Words.tsx')).toBe(false);
    expect(result.left.some(l => /not safe to write into code/.test(l.reason))).toBe(true);
    writeFixes(folder, result);
    expect(read(folder, 'src/Words.tsx')).toBe(before);
  });

  test('does nothing without a word call', () => {
    const folder = copy();
    const { wordCall: _, words: __, ...rest } = options(folder);
    const result = planFixes(scan(folder), rest);
    expect(result.changes.some(c => c.file === 'src/Words.tsx')).toBe(false);
  });
});

describe('controls', () => {
  test('a clean button and text input become the shared tags; a button with a class and a checkbox stay', () => {
    const folder = copy();
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Controls.tsx')).toBe(
      [
        "import { go } from './go';",
        "import { Button } from '@acme/ui';",
        "import { TextField } from '@acme/ui';",
        '',
        'export const Controls = () => (',
        '  <div>',
        '    <Button onClick={() => go()}>{label}</Button>',
        '    <button className="x" onClick={go}>{label}</button>',
        '    <TextField type="email" id="mail" value={v} onChange={set} aria-label="Mail" />',
        '    <input type="checkbox" id="tick" aria-label="Tick" />',
        '  </div>',
        ');',
        '',
      ].join('\n'),
    );
  });

  test('says why it left a control alone', () => {
    const folder = copy();
    const result = planFixes(scan(folder), options(folder));
    expect(result.left.some(l => /className attribute does not map cleanly/.test(l.reason))).toBe(true);
  });

  test('without the tag given, controls are not looked at', () => {
    const folder = copy();
    const { button: _, textField: __, ...rest } = options(folder);
    expect(planFixes(scan(folder), rest).changes.some(c => c.file === 'src/Controls.tsx')).toBe(false);
  });

  test('a multi-line button is changed on both tags', () => {
    const folder = copy();
    writeFileSync(join(folder, 'src/Multi.tsx'), "import { Button } from '@acme/ui';\nexport const M = () => (\n  <button\n    onClick={go}\n    disabled\n  >\n    {label}\n  </button>\n);\n");
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    const text = read(folder, 'src/Multi.tsx');
    expect(text).toContain('<Button\n    onClick={go}');
    expect(text).toContain('</Button>');
    expect(text).not.toContain('</button>');
  });
});

describe('dry run, writing and the re-scan', () => {
  test('a dry run changes nothing and prints a diff', () => {
    const folder = copy();
    const before = read(folder, 'src/Colour.tsx');
    const run = Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']);
    const findings = join(folder, 'findings.json');
    writeFileSync(findings, run.stdout.toString());
    const fix = Bun.spawnSync(['bun', CLI, 'fix', findings, '--project', folder, '--tokens', join(folder, 'styles', 'tokens.css')]);
    expect(fix.exitCode).toBe(0);
    expect(fix.stdout.toString()).toContain('This was a dry run');
    expect(fix.stdout.toString()).toContain("+ ");
    expect(read(folder, 'src/Colour.tsx')).toBe(before);
  });

  test('--write changes the files and the re-scan confirms every change cleared its findings', () => {
    const folder = copy();
    const findings = join(folder, 'before.json');
    writeFileSync(findings, Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']).stdout.toString());
    const keys = join(folder, 'keys.json');
    const fix = Bun.spawnSync(['bun', CLI, 'fix', findings, '--project', folder, '--tokens', join(folder, 'styles', 'tokens.css'), '--words', join(folder, 'words', 'en.json'), '--word-call', 'word', '--button', 'Button', '--button-from', '@acme/ui', '--text-field', 'TextField', '--text-field-from', '@acme/ui', '--write', '--keys-out', keys]);
    expect(fix.exitCode).toBe(0);
    const after = join(folder, 'after.json');
    writeFileSync(after, Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']).stdout.toString());
    const verify = Bun.spawnSync(['bun', CLI, 'verify', findings, after, '--keys', keys]);
    expect(verify.exitCode).toBe(0);
    expect(verify.stdout.toString()).toMatch(/(\d+) of \1 findings are cleared/);
  });

  test('verify exits 1 when a finding is still there', () => {
    const before = parseFindings(JSON.stringify({ formatVersion: 1, folder: 'x', findings: [{ kind: 'typed-in-colour', file: 'a', line: 1, what: 'A colour typed in: #fff.', instead: 'x', key: 'k1' }] }));
    expect(verifyCleared(before, before, ['k1']).stillThere).toEqual(['k1']);
  });

  test('the diff names each file and line', () => {
    const folder = copy();
    const diff = formatDiff(planFixes(scan(folder), options(folder)));
    expect(diff).toContain('--- src/Colour.tsx');
    expect(diff).toContain("+ export const Exact = () => <p style={{ color: 'var(--color-action)' }}>x</p>;");
  });
});

describe('apps/messy-app', () => {
  test('with every codemod on, only the unambiguous findings change and nothing else does', () => {
    const folder = mkdtempSync(join(tmpdir(), 'migrate-messy-'));
    made.push(folder);
    cpSync(join(ROOT, 'apps', 'messy-app'), folder, { recursive: true });
    const findings = scan(folder);
    const result = planFixes(findings, { project: folder, tokens: [join(ROOT, 'definition', 'brands')], button: { tag: 'Button', importLine: "import { Button } from '@acme/ui';" } });
    const clearable = result.changes.reduce((n, c) => n + c.findings.length, 0);
    expect(clearable).toBeLessThan(findings.findings.length / 2);
    writeFixes(folder, result);
    const after = scan(folder);
    const verified = verifyCleared(findings, after, result.expected);
    expect(verified.stillThere).toEqual([]);
  });
});

describe('files outside the project', () => {
  test('a finding whose file climbs out of the project, or links out of it, is never read or written', () => {
    const folder = copy();
    const outside = mkdtempSync(join(tmpdir(), 'migrate-outside-'));
    made.push(outside);
    const findings = scan(folder);
    const first = findings.findings.find(f => f.kind === 'typed-in-colour');
    expect(first).toBeDefined();
    if (first === undefined) return;
    const original = read(folder, first.file);
    writeFileSync(join(outside, 'victim.tsx'), original);
    symlinkSync(join(outside, 'victim.tsx'), join(folder, 'linked.tsx'));
    const climbing = { ...findings, findings: [{ ...first, file: `../${basename(outside)}/victim.tsx` }, { ...first, file: 'linked.tsx' }] };
    const result = planFixes(climbing, options(folder));
    expect(result.changes).toEqual([]);
    const forged = { ...result, changes: [{ file: `../${basename(outside)}/victim.tsx`, edits: [{ line: first.line, before: '', after: 'changed' }], addedImports: [], findings: [] }] };
    expect(() => writeFixes(folder, forged)).toThrow('is not a file inside the project');
    expect(readFileSync(join(outside, 'victim.tsx'), 'utf8')).toBe(original);
  });
});
