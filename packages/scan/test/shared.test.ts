import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, EMPTY_CONFIG } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { scanInDetail } from '../src/scan.ts';
import { readImports, readPackageExports } from '../src/shared.ts';
import type { ScanDetail, SharedEntry } from '../src/types.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-shared-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

const ACME: readonly SharedEntry[] = [
  { name: 'Button', purpose: '', level: 'atom', importPath: '@acme/ui' },
  { name: 'Heading', purpose: '', level: 'atom', importPath: '@acme/ui' },
  { name: 'Input', purpose: '', level: 'atom', importPath: '@acme/ui' },
  { name: 'Card', purpose: '', level: 'atom', importPath: '@acme/ui' },
  { name: 'AttachmentList', purpose: '', level: 'molecule', importPath: '@acme/ui/composites/attachment-list' },
  { name: 'PlanCard', purpose: '', level: 'molecule', importPath: '@acme/ui/composites/plan-card' },
];

function generic(shared: Partial<ResolvedConfig['shared']> = {}): ResolvedConfig {
  return { ...EMPTY_CONFIG, shared: { ...EMPTY_CONFIG.shared, list: ACME, importSources: ['@acme/ui', '@acme/ui/*', '!@acme/ui/testing'], ...shared } };
}

function scanApp(files: Readonly<Record<string, string>>, config: ResolvedConfig = generic()): ScanDetail {
  return scanInDetail(folderWith(files), [], { config });
}

function insteadFor(detail: ScanDetail, start: string): string[] {
  return detail.findings.filter(finding => finding.what.startsWith(start)).map(finding => finding.instead);
}

describe('reading imports', () => {
  test('default, named, aliased and namespace imports, not type imports', () => {
    const imports = readImports(`
      import Btn from '@acme/ui/button';
      import { Card as C, Heading, type Props } from "@acme/ui";
      import * as UI from '@acme/ui';
      import Layout, { Slot } from './layout';
      import type { Theme } from '@acme/ui';
    `);
    expect(imports.get('Btn')).toEqual({ specifier: '@acme/ui/button', imported: 'default' });
    expect(imports.get('C')).toEqual({ specifier: '@acme/ui', imported: 'Card' });
    expect(imports.get('Heading')).toEqual({ specifier: '@acme/ui', imported: 'Heading' });
    expect(imports.get('UI')).toEqual({ specifier: '@acme/ui', imported: '*' });
    expect(imports.get('Slot')).toEqual({ specifier: './layout', imported: 'Slot' });
    expect(imports.has('Props')).toBe(false);
    expect(imports.has('Theme')).toBe(false);
  });
});

describe('shared uses', () => {
  test('a tag imported from a shared source is a shared use, not a finding', () => {
    const detail = scanApp({ 'Screen.tsx': `import { Button } from '@acme/ui';\nexport function Screen() {\n  return <Button onClick={go}>{label}</Button>;\n}\n` });
    expect(detail.sharedUses).toBe(1);
    expect(detail.fromSharedList).toBe(1);
    expect(detail.counts['hand-rolled-control']).toBe(0);
  });

  test('aliases, defaults and namespaces count', () => {
    const detail = scanApp({
      'Screen.tsx': `import Btn from '@acme/ui/button';
import { Card as C } from '@acme/ui';
import * as UI from '@acme/ui';
export function Screen() {
  return <C><Btn>{a}</Btn><UI.Dialog.Title>{b}</UI.Dialog.Title></C>;
}
`,
    });
    expect(detail.sharedUses).toBe(3);
  });

  test('! leaves a source out, and other components are the app own', () => {
    const detail = scanApp({
      'Screen.tsx': `import { renderWithTheme } from '@acme/ui/testing';
import { Fake } from '@acme/ui/testing';
import { Local } from './Local';
export function Screen() {
  return <main><Fake /><Local /></main>;
}
`,
    });
    expect(detail.sharedUses).toBe(0);
    expect(detail.counts['hand-rolled-control']).toBe(0);
  });

  test('a package import path counts as a shared source on its own', () => {
    const detail = scanApp(
      { 'Screen.tsx': `import { Button } from '@acme/ui';\nexport function Screen() {\n  return <Button>{a}</Button>;\n}\n` },
      generic({ importSources: [] }),
    );
    expect(detail.sharedUses).toBe(1);
  });
});

describe('package exports', () => {
  test('follow re-exports and skip types', () => {
    const folder = folderWith({
      'ui/src/index.ts': `export * from './a';\nexport { B as Bee, type T } from './b';\nexport type { U } from './u';\nexport * as Icons from './icons';\nexport const API_URL = '/x';\nexport function useThing() {}\n`,
      'ui/src/a.tsx': `export function Alpha() {}\nexport const Beta = () => null;\nexport interface AlphaProps {}\nexport class Gamma {}\n`,
      'ui/src/b.ts': `export const B = 1;\n`,
    });
    const names = readPackageExports(join(folder, 'ui/src/index.ts'), '@acme/ui').map(entry => entry.name);
    expect(names.sort()).toEqual(['Alpha', 'Bee', 'Beta', 'Gamma', 'Icons']);
    expect(readPackageExports(join(folder, 'ui/src/index.ts'), '@acme/ui')[0]?.importPath).toBe('@acme/ui');
  });

  test('composites come from the folders the pattern matches', () => {
    const folder = folderWith({
      'ui/src/index.ts': `export function Button() {}\n`,
      'ui/src/composites/plan-card/index.tsx': `export function PlanCard() {}\n`,
      'ui/src/composites/team-list/index.tsx': `export { TeamList } from './TeamList';\n`,
    });
    const entries = readPackageExports(join(folder, 'ui/src/index.ts'), '@acme/ui', join(folder, 'ui/src/composites/*/index.tsx'));
    expect(entries).toContainEqual({ name: 'PlanCard', purpose: '', level: 'molecule', importPath: '@acme/ui/composites/plan-card' });
    expect(entries).toContainEqual({ name: 'TeamList', purpose: '', level: 'molecule', importPath: '@acme/ui/composites/team-list' });
    expect(entries).toContainEqual({ name: 'Button', purpose: '', level: 'atom', importPath: '@acme/ui' });
  });

  test('a re-export cycle ends', () => {
    const folder = folderWith({ 'a.ts': `export * from './b';\nexport function Alpha() {}\n`, 'b.ts': `export * from './a';\nexport function Beta() {}\n` });
    expect(readPackageExports(join(folder, 'a.ts'), '@x').map(entry => entry.name).sort()).toEqual(['Alpha', 'Beta']);
  });

  test('a missing entry is a plain error', () => {
    expect(() => readPackageExports('/no/such/index.ts', '@x')).toThrow(ConfigError);
    expect(() => readPackageExports('/no/such/index.ts', '@x')).toThrow('/no/such/index.ts');
  });

  test('the scan reads packageExports from the config', () => {
    const lib = folderWith({ 'index.ts': `export function Button() {}\n` });
    const detail = scanApp(
      { 'Screen.tsx': `export function Screen() {\n  return <main><button>{a}</button></main>;\n}\n` },
      { ...EMPTY_CONFIG, shared: { ...EMPTY_CONFIG.shared, packageExports: [{ entry: join(lib, 'index.ts'), importPath: '@lib/ui' }] } },
    );
    expect(insteadFor(detail, 'A button built by hand')).toEqual(['Use Button from @lib/ui.']);
  });
});

describe('advice', () => {
  const SCREEN = `export function TeamScreen() {
  return (
    <main>
      <h2>{title}</h2>
      <button>{label}</button>
      <input aria-label={x} />
      <div className="member-card">{y}</div>
      <table>{rows}</table>
      <div onClick={go}>{z}</div>
    </main>
  );
}
`;

  test('names the export and its import path', () => {
    const detail = scanApp({ 'TeamScreen.tsx': SCREEN });
    expect(insteadFor(detail, 'A button built by hand')).toEqual(['Use Button from @acme/ui.', 'Use Button from @acme/ui.']);
    expect(insteadFor(detail, 'A heading built by hand')).toEqual(['Use Heading from @acme/ui.']);
    expect(insteadFor(detail, 'A text input built by hand')).toEqual(['Use Input from @acme/ui.']);
    expect(insteadFor(detail, 'A card built by hand')).toEqual(['Use Card from @acme/ui.']);
    expect(insteadFor(detail, 'A click handler on a <div>')).toEqual(['Use Button from @acme/ui. It works with a keyboard.']);
  });

  test('explicit roles win over the default names', () => {
    const detail = scanApp({ 'TeamScreen.tsx': SCREEN }, generic({ roles: { button: 'PlanCard' } }));
    expect(insteadFor(detail, 'A button built by hand')[0]).toBe('Use PlanCard from @acme/ui/composites/plan-card.');
  });

  test('no match says so plainly', () => {
    const detail = scanApp({ 'TeamScreen.tsx': SCREEN }, generic({ list: [] }));
    expect(insteadFor(detail, 'A button built by hand')[0]).toBe('Nothing in your component library does this yet. Add one there, then use it here.');
    expect(insteadFor(detail, 'A click handler on a <div>')).toEqual(['Use a real button.']);
  });

  test('composites need every word of their name under the generic preset', () => {
    const detail = scanApp({ 'TeamScreen.tsx': SCREEN });
    expect(insteadFor(detail, 'A table built by hand')).toEqual([]);
    expect(detail.findings.some(finding => finding.instead.includes('AttachmentList'))).toBe(false);
  });

  test('generic wording for colours, words and calls', () => {
    const detail = scanApp({ 'A.tsx': `export function A() {\n  fetch('/api/plans');\n  return <p style={{ color: '#ff0000' }}>Hello there friend</p>;\n}\n` });
    expect(insteadFor(detail, 'A colour typed in')).toEqual(['Use a colour token from your token files. Do not type colours in.']);
    expect(insteadFor(detail, 'Words typed into the screen')).toEqual(['Put the words in your translation files and use them by key.']);
    expect(insteadFor(detail, 'A backend call written by hand')).toEqual(['Go through your API layer. If the call is not there yet, add it there first.']);
  });

  test('generic advice never names the product', () => {
    const detail = scanApp({ 'TeamScreen.tsx': SCREEN }, generic({ list: [] }));
    for (const finding of detail.findings) expect(`${finding.what} ${finding.instead}`).not.toMatch(/block|definition|brand files|contract|InRegister/i);
  });
});
