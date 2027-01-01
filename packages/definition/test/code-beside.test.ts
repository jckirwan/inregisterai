import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition, MOST_BESIDE_BYTES, MOST_BESIDE_FILES } from '../src/load.ts';

const SAMPLE = join(import.meta.dir, '..', '..', '..', 'definition');
const scratch = mkdtempSync(join(tmpdir(), 'ir-beside-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("the files an atom imports from its card's folder", () => {
  // The smallest site there is: the sample's own manifest, with one folder of its own.
  const root = join(scratch, 'definition');
  cpSync(SAMPLE, root, { recursive: true });
  const own = join(root, 'own');
  mkdirSync(join(own, 'chart'), { recursive: true });
  writeFileSync(join(root, 'inregister.json'), JSON.stringify({ name: 'beside', brands: ['a'], languages: ['en'], registerFrom: ['own'] }));
  writeFileSync(join(own, 'chart.json'), JSON.stringify({ name: 'chart', level: 'atom', kind: 'coded', purpose: 'A chart.', control: 'canvas', targets: { web: 'chart/web.ts' } }));
  writeFileSync(join(own, 'chart', 'web.ts'), "import { draw } from './draw';\nimport type { Shape } from './types.ts';\nimport '../../outside.ts';\nexport class IrChart {}\n");
  writeFileSync(join(own, 'chart', 'draw.ts'), "export { more } from './more.js';\nexport const draw = 1;\n");
  writeFileSync(join(own, 'chart', 'more.ts'), 'export const more = 2;\n');
  writeFileSync(join(own, 'chart', 'types.ts'), 'export type Shape = 1;\n');
  writeFileSync(join(scratch, 'outside.ts'), 'export const outside = 3;\n');

  test('are read, each once, and theirs in turn; a type and a file outside the folder are not', () => {
    const texts = loadDefinition(root).codeBeside?.['chart'] ?? [];
    expect(texts.map(text => text.split('\n')[0])).toEqual(["export { more } from './more.js';", 'export const more = 2;']);
  });

  test('a card that imports none has no entry', () => {
    expect(loadDefinition(SAMPLE).codeBeside?.['wordmark']).toBeUndefined();
  });
});

describe('what is not followed, and where the reading stops', () => {
  /** A site of its own, with these files under `own/`, and an atom card for each name. */
  function site(name: string, atoms: readonly string[], files: Readonly<Record<string, string>>): string {
    const root = join(scratch, name, 'definition');
    cpSync(SAMPLE, root, { recursive: true });
    const own = join(root, 'own');
    mkdirSync(own, { recursive: true });
    writeFileSync(join(root, 'inregister.json'), JSON.stringify({ name, brands: ['a'], languages: ['en'], registerFrom: ['own'] }));
    for (const atom of atoms) writeFileSync(join(own, `${atom}.json`), JSON.stringify({ name: atom, level: 'atom', kind: 'coded', purpose: 'A test atom.', control: 'self', targets: { web: `${atom}/web.ts` } }));
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(own, path, '..'), { recursive: true });
      writeFileSync(join(own, path), text);
    }
    return root;
  }
  const beside = (root: string, card: string): readonly string[] => loadDefinition(root).codeBeside?.[card] ?? [];

  test("another atom's own code is checked as that atom's, and a file that is no card's code is still read", () => {
    const root = site('other', ['own-knob', 'own-meter'], {
      'own-knob/web.ts': "import { round } from '../own-meter/web.ts';\nimport '../shared/list.ts';\n",
      'own-meter/web.ts': "document.createElement('ul');\n",
      'shared/list.ts': 'export const shared = 1;\n',
    });
    expect(beside(root, 'own-knob')).toEqual(['export const shared = 1;\n']);
  });

  test('a loop of imports reads each file once', () => {
    const root = site('loop', ['own-knob'], { 'own-knob/web.ts': "import './a.ts';\n", 'own-knob/a.ts': "import './b.ts';\n", 'own-knob/b.ts': "import './a.ts';\nimport './web.ts';\n" });
    expect(beside(root, 'own-knob')).toHaveLength(2);
  });

  test('neither `..` nor a link leaves the folder', () => {
    const root = site('leave', ['own-knob'], { 'own-knob/web.ts': "import '../../away.ts';\nimport './link.ts';\nimport './linked/away.ts';\n" });
    writeFileSync(join(root, 'away.ts'), 'export const away = 1;\n');
    symlinkSync(join(root, 'away.ts'), join(root, 'own', 'own-knob', 'link.ts'));
    mkdirSync(join(scratch, 'leave', 'elsewhere'));
    writeFileSync(join(scratch, 'leave', 'elsewhere', 'away.ts'), 'export const away = 2;\n');
    symlinkSync(join(scratch, 'leave', 'elsewhere'), join(root, 'own', 'own-knob', 'linked'));
    expect(beside(root, 'own-knob')).toEqual([]);
  });

  test('more files, or more bytes, than the limit is said, not passed over', () => {
    const many = Array.from({ length: MOST_BESIDE_FILES + 1 }, (_, at) => at);
    const files = site('many', ['own-knob'], {
      'own-knob/web.ts': many.map(at => `import './f${at}.ts';`).join('\n'),
      ...Object.fromEntries(many.map(at => [`own-knob/f${at}.ts`, 'export {};\n'])),
    });
    const big = site('big', ['own-knob'], { 'own-knob/web.ts': "import './big.ts';\n", 'own-knob/big.ts': '/'.repeat(MOST_BESIDE_BYTES + 1) });
    for (const root of [files, big]) expect(JSON.stringify(loadDefinition(root))).toContain('not all of it can be checked');
    expect(beside(files, 'own-knob')).toHaveLength(MOST_BESIDE_FILES);
    expect(beside(big, 'own-knob')).toEqual([]);
  });
});
