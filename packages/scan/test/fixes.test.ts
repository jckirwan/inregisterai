import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_CONFIG } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { scanInDetail } from '../src/scan.ts';
import type { FindingKind, ScanDetail } from '../src/types.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-fixes-'));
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
  return detail.findings.filter(finding => finding.kind === kind).map(finding => `${finding.what} ${finding.instead}`);
}

const CARD = { name: 'Card', purpose: '', level: 'atom', importPath: '@acme/ui' };

describe('tokens', () => {
  test('custom properties in token files become settings, and the advice names the nearest one', () => {
    const tokens = folderWith({ 'theme/colours.css': ':root {\n  --brand-primary: #2447f9;\n  --brand-surface: rgb(250 250 250);\n  --space-2: 8px;\n}\n' });
    const detail = scanApp(
      { 'A.tsx': `export function A() {\n  return <p style={{ color: '#2448f8' }}>{x}</p>;\n}\n` },
      { ...EMPTY_CONFIG, tokens: { ...EMPTY_CONFIG.tokens, css: [join(tokens, 'theme/*.css')] } },
    );
    expect(of(detail, 'typed-in-colour')).toEqual(['A colour typed in: #2448f8. Use the token --brand-primary. It is the closest one in your token files.']);
  });

  test('token files inside the scanned folder are not reported as typed-in colours', () => {
    const folder = folderWith({ 'src/tokens.css': ':root {\n  --brand-primary: #2447f9;\n}\n', 'src/app.css': '.a { color: #2447f9; }\n' });
    const detail = scanInDetail(folder, [], { config: { ...EMPTY_CONFIG, tokens: { ...EMPTY_CONFIG.tokens, css: [join(folder, 'src/tokens.css')] } } });
    expect(of(detail, 'typed-in-colour')).toEqual(['A colour typed in: #2447f9. Use the token --brand-primary. It is the closest one in your token files.']);
  });
});

describe('colours', () => {
  test('a var() fallback is not reported, in CSS or in code', () => {
    const detail = scanApp({
      'a.css': '.a { color: var(--text, #fff); background: var(--bg, var(--x, rgb(0 0 0))); border-color: red; }\n',
      'B.tsx': `export function B() {\n  return <p style={{ color: 'var(--x, #123456)', background: 'white' }}>{x}</p>;\n}\n`,
    });
    expect(of(detail, 'typed-in-colour').map(line => line.split('.')[0])).toEqual(['A colour typed in: red', 'A colour typed in: white']);
  });
});

describe('cards', () => {
  test('utility classes are not cards, and a real card class still is', () => {
    const detail = scanApp(
      {
        'A.tsx': `export function A() {
  return (
    <main>
      <div className="bg-card text-card-foreground hover:bg-card">{a}</div>
      <div className="member-card">{b}</div>
    </main>
  );
}
`,
      },
      { ...EMPTY_CONFIG, shared: { ...EMPTY_CONFIG.shared, list: [CARD] } },
    );
    expect(of(detail, 'hand-rolled-control')).toEqual(['A card built by hand: class "member-card". Use Card from @acme/ui.']);
  });
});

describe('labels', () => {
  test('an htmlFor expression ties to the same id expression', () => {
    const detail = scanApp({
      'A.tsx': `export function A() {
  const id = useId();
  return (
    <form>
      <label htmlFor={id}>{label}</label>
      <input id={id} />
      <label htmlFor={\`\${id}-b\`}>{label}</label>
      <input id={\`\${id}-b\`} />
      <input id={other} />
    </form>
  );
}
`,
    });
    expect(of(detail, 'accessibility-gap')).toHaveLength(1);
  });

  test('hidden and aria-hidden inputs need no label', () => {
    const detail = scanApp({ 'A.tsx': `export function A() {\n  return <form><input hidden /><input aria-hidden="true" tabIndex={-1} /><input /></form>;\n}\n` });
    expect(of(detail, 'accessibility-gap')).toHaveLength(1);
  });
});

describe('words', () => {
  test('a t() fallback is not typed-in words, and a bare literal still is', () => {
    const detail = scanApp({ 'A.tsx': `export function A() {\n  return <p>{t('a.b', 'Save changes')}<span>{'Save changes'}</span></p>;\n}\n` });
    expect(of(detail, 'typed-in-words')).toHaveLength(1);
  });
});
