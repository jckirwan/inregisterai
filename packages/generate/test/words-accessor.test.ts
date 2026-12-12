import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../src/index.ts';
import { wordsAccessor } from '../src/words-accessor.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const folder = mkdtempSync(join(tmpdir(), 'inregister-words-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('the typed word() for apps that draw their own screens', () => {
  const file = wordsAccessor(SAMPLE);
  const code = String(file.content);

  test('is written to web/words.ts with the web target', () => {
    expect(file.path).toBe('web/words.ts');
    expect(generate(SAMPLE).some(f => f.path === 'web/words.ts')).toBe(true);
  });

  test('has every key and every language as a type', () => {
    for (const key of Object.keys(SAMPLE.words[SAMPLE.manifest.defaultLanguage] ?? {})) expect(code).toContain(JSON.stringify(key));
    expect(code).toContain('export type Language = "en" | "es" | "fr";');
  });

  test('gives the words in the language set, fills values, and picks number forms', async () => {
    const path = join(folder, 'words.ts');
    writeFileSync(path, code);
    const words = (await import(path)) as { word: (key: string, values?: Record<string, string | number>) => string; setLanguage: (l: string) => void };
    expect(words.word('signup.submit')).toBe(SAMPLE.words['en']?.['signup.submit'] as string);
    expect(words.word('team.count', { count: 1 })).toBe('1 person');
    expect(words.word('team.count', { count: 3 })).toBe('3 people');
    words.setLanguage('es');
    expect(words.word('signup.submit')).toBe(SAMPLE.words['es']?.['signup.submit'] as string);
  });
});
