import { afterAll, describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importedPaths, isFileName, loadDefinition, MOST_CODE_BYTES, MOST_FILE_NAME, readCode } from '../src/index.ts';

const SAMPLE = join(import.meta.dir, '..', '..', '..', 'definition');
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'ir-place-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('a name that becomes a file', () => {
  test('has letters, digits, dots, hyphens and underscores, and is not too long', () => {
    for (const name of ['button', 'team.list', 'pt-BR', '_made', 'a'.repeat(MOST_FILE_NAME)]) expect(isFileName(name)).toBe(true);
    for (const name of ['', '.', '..', '.made', '-made', 'a/b', 'a\\b', 'a b', 'a\n', 'constructor', '__proto__', 'a'.repeat(MOST_FILE_NAME + 1), 5, undefined]) expect(isFileName(name)).toBe(false);
  });
});

describe('the code a card names', () => {
  const root = join(scratch, 'site', 'definition');
  cpSync(SAMPLE, root, { recursive: true });
  const own = join(root, 'own');
  mkdirSync(own);
  writeFileSync(join(root, 'inregister.json'), JSON.stringify({ name: 'place', brands: ['a'], languages: ['en'], registerFrom: ['own', '../kit'] }));
  const outside = join(scratch, 'outside.ts');
  writeFileSync(outside, 'export const outside = 1;');
  mkdirSync(join(scratch, 'site', 'kit'));
  writeFileSync(join(scratch, 'site', 'kit', 'kept.ts'), 'export const kept = 1;');
  writeFileSync(join(own, 'large.ts'), '/'.repeat(MOST_CODE_BYTES + 1));
  symlinkSync(outside, join(own, 'link.ts'));
  execFileSync('mkfifo', [join(own, 'pipe.ts')]);
  const card = (name: string, web: unknown, kind = 'coded') => writeFileSync(join(own, `${name}.json`), JSON.stringify({ name, level: kind === 'coded' ? 'atom' : 'block', kind, purpose: 'Made for a test.', targets: { web } }));
  card('at-large', 'large.ts');
  card('at-link', 'link.ts');
  card('at-pipe', 'pipe.ts');
  card('at-device', '/../../../../../../../../../../../../dev/zero');
  card('at-outside', '../../../outside.ts');
  card('at-number', 5);
  card('at-kit', '../../kit/kept.ts');
  card('at-nothing', 'nothing.ts');
  card('not-coded', '../../../outside.ts', 'composition');
  card('behaves', 'pipe.ts', 'behaviour');

  test('is read only when it is an ordinary file in a known folder; any other is a load problem and the rest still loads', () => {
    const loaded = loadDefinition(root);
    const said = (name: string): string => loaded.loadProblems.filter(problem => problem.startsWith(`own/${name}.json`)).join('\n');
    expect(said('at-large')).toContain('is larger than');
    expect(said('at-link')).toContain('is outside the definition');
    expect(said('at-pipe')).toContain('is not an ordinary file');
    expect(said('at-device')).not.toBe('');
    expect(said('at-outside')).toContain('is outside the definition');
    expect(said('at-number')).toContain('is not the path of a file');
    expect(said('behaves')).toContain('is not an ordinary file');
    expect(said('at-kit')).toBe('');
    // The check says that a file is missing (IR701), and warns of code on a card that is not coded (IR191).
    expect(said('at-nothing')).toBe('');
    expect(said('not-coded')).toBe('');
    expect(loaded.sources['at-kit']?.['web']).toContain('kept');
    expect(JSON.stringify([loaded.sources, loaded.behaviourSources])).not.toContain('outside = 1');
  });

  test('gives nothing when it is not there', () => expect(readCode(join(own, 'nothing.ts'), [own])).toBeUndefined());
});

describe('the paths a file of code imports', () => {
  test('are found in each way to write them, and not for a type alone', () => {
    const text = [
      "import { a } from './a.ts';",
      "import {\n  b,\n} from \"../b.ts\";",
      "import './c.ts';",
      "import type { D } from './d.ts';",
      "export { e } from './e.ts';",
      "export type { F } from './f.ts';",
      "const g = await import('./g.ts');",
      "const h = './h.ts';",
      "import i from 'package';",
    ].join('\n');
    expect(importedPaths(text)).toEqual(['./a.ts', '../b.ts', './c.ts', './e.ts', './g.ts']);
  });

  test('are found in a time that grows with the text and no faster', () => {
    for (const part of ['import ', 'import a from ', 'export ', 'import type ', "'./", '(', 'import(', ' ']) {
      const start = performance.now();
      importedPaths(`import${part.repeat(Math.ceil(MOST_CODE_BYTES / part.length))} from './last.ts'`);
      // It takes a few hundredths of a second. The room is for a busy machine.
      expect(performance.now() - start).toBeLessThan(5_000);
    }
  });
});
