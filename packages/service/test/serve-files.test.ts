import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Registry } from '../src/registry.ts';
import { parseServeArgs } from '../src/serve.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'inregister-serve-files-'));
for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('serve --files, the folder a site serves as it stands (#375)', () => {
  test('is read from the command line', () => {
    expect(parseServeArgs(['definition', '--out', 'src/inregister', '--files', 'public']).filesDir).toBe('public');
    expect(() => parseServeArgs(['--files'])).toThrow('--files needs a folder.');
    expect(() => parseServeArgs(['--files', '--public'])).toThrow('--files needs a folder.');
  });

  test('gets every font and picture file after an accepted change', async () => {
    const registry = new Registry(join(tmp, 'definition'), { outDir: join(tmp, 'out'), filesDir: join(tmp, 'public') });
    const answer = registry.register({ words: Object.fromEntries(['en', 'es', 'fr'].map(language => [language, { 'serve-files.title': 'Hello' }])) });
    expect(answer.problems.filter(one => one.severity === 'error')).toEqual([]);
    expect(existsSync(join(tmp, 'public', 'assets', 'files'))).toBe(true);
    expect(readdirSync(join(tmp, 'public', 'assets', 'files')).sort()).toEqual(readdirSync(join(tmp, 'out', 'web', 'assets', 'files')).sort());
  }, 60_000);
});
