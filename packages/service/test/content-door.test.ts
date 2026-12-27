/**
 * The content registry at the door (0054): a formatter of the site's own registers as words and page content do, `find` gives
 * words already written, and the product's words are never written into the site's files (0139).
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const LANGUAGES = ['en', 'es', 'fr'];
let tmp = '';
let registry: Registry;
const read = (file: string): Record<string, unknown> => JSON.parse(readFileSync(join(tmp, 'definition', file), 'utf8')) as Record<string, unknown>;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-content-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The site says none of the product's words for itself.
  for (const language of LANGUAGES) {
    const words = read(join('words', `${language}.json`));
    delete words['format.missing'];
    delete words['constraint.required'];
    writeFileSync(join(tmp, 'definition', 'words', `${language}.json`), `${JSON.stringify(words, null, 2)}\n`);
  }
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const DISTANCE = { purpose: 'A distance in kilometres.', kind: 'unit', unit: 'kilometer', cases: [{ value: 5, language: 'en', gives: '5 km' }] };

describe('the content registry at the door', () => {
  test('a formatter of the site\'s own is taken, written, and found', () => {
    expect(registry.register({ formatters: { distance: DISTANCE } }).problems.filter(one => one.severity === 'error')).toEqual([]);
    expect(read('formatters.json')['distance']).toEqual(DISTANCE);
    expect(registry.find('distance').formatters?.map(one => one.name)).toContain('distance');
    expect(registry.register({ formatters: { distance: null as never } }).accepted).toBe(true);
    expect(read('formatters.json')['distance']).toBeUndefined();
  });

  test('a wrong card and a change to a product formatter are refused', () => {
    expect(registry.register({ formatters: { distance: { ...DISTANCE, unit: 'kilometres' } } }).problems.map(one => one.code)).toContain('IR315');
    expect(registry.register({ formatters: { distance: { ...DISTANCE, cases: [null] } as never } }).problems.map(one => one.code)).toContain('IR315');
    expect(registry.register({ formatters: { money: DISTANCE } }).accepted).toBe(false);
  });

  test('a word change writes none of the product\'s words, and they are still said', () => {
    const added = Object.fromEntries(LANGUAGES.map(language => [language, { 'nav.added': 'Added' }]));
    expect(registry.register({ words: added, edits: [] }).accepted).toBe(true);
    for (const language of LANGUAGES) {
      expect(read(join('words', `${language}.json`))['format.missing']).toBeUndefined();
      expect(registry.definition.words[language]?.['constraint.required']).toBeDefined();
    }
    expect(existsSync(join(tmp, 'definition', 'words', 'de.json'))).toBe(false);
  });

  test('a word only the product holds cannot be taken out', () => {
    const answer = registry.register({ remove: { words: ['format.missing'] } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('product\'s words');
  });

  test('find gives a word already written, by its text', () => {
    expect(registry.findWords('team loaded').map(one => one.key)).toContain('team.failed');
    expect(registry.findWords('a')).toEqual([]);
  });
});
