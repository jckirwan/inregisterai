import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '../src/load.ts';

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
