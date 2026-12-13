import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'inregister-app-words-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A small definition folder, with `app-words.json` written as given (or not at all). */
function folder(name: string, appWords?: unknown): string {
  const root = join(dir, name);
  mkdirSync(root, { recursive: true });
  const manifest = { name: 'Words', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [] };
  writeFileSync(join(root, 'inregister.json'), JSON.stringify(manifest));
  if (appWords !== undefined) writeFileSync(join(root, 'app-words.json'), JSON.stringify(appWords));
  return root;
}

describe('app-words.json, the word keys an app reads (#105)', () => {
  test('is read as a list of keys and families', () => {
    expect(loadDefinition(folder('listed', { keys: ['nav.home', 'footer.*'] })).appWords).toEqual(['nav.home', 'footer.*']);
  });

  test('is absent when there is no file', () => {
    expect(loadDefinition(folder('none')).appWords).toBeUndefined();
  });

  test('a wrong shape is a load problem, not a crash', () => {
    const definition = loadDefinition(folder('wrong', ['nav.home']));
    expect(definition.appWords).toEqual([]);
    expect(definition.loadProblems.some(problem => problem.startsWith('app-words.json must be'))).toBe(true);
  });
});
