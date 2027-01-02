import { afterAll, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { machinePaths, refuseMachinePaths } from './machine-paths.ts';

const ROOT = resolve(import.meta.dir, '..', '..');
const made = mkdtempSync(join(tmpdir(), 'machine-paths-'));
afterAll(() => rmSync(made, { recursive: true, force: true }));
let n = 0;
const holding = (text: string): string => {
  const folder = join(made, String(++n));
  mkdirSync(join(folder, 'dist'), { recursive: true });
  writeFileSync(join(folder, 'dist', 'a.js'), text);
  return folder;
};

test.each([
  ['the repository', `var __dirname = "${ROOT}/node_modules/x";`, ROOT],
  ['the home folder', '// ../../../../Users/someone/code/a.ts', '/Users/someone'],
  ['the temp folder', 'x = "/private/var/folders/ab/T/y"', '/var/folders/ab/T'],
  ['a Windows path in a string', 'x = "C:\\\\Users\\\\someone\\\\a"', 'C:\\Users\\someone'],
])('a file that holds %s is refused, and the reason does not repeat the path', (_name, text, path) => {
  const folder = holding(text);
  expect(machinePaths(folder, [path])).toEqual(['dist/a.js']);
  expect(() => refuseMachinePaths(folder, [path])).toThrow(/dist\/a\.js/);
  expect(() => refuseMachinePaths(folder, [path])).not.toThrow(path);
});
test('another folder that starts the same, and a folder every machine has, are fine', () => {
  expect(machinePaths(holding('"/Users/someone-else/a" "/tmp/a"'), ['/Users/someone', '/tmp'])).toEqual([]);
});
test('without paths given, it looks for the repository, the home folder and the temp folder', () => {
  expect(machinePaths(holding(`"${ROOT}/a"`))).toEqual(['dist/a.js']);
  if (homedir().split('/').length > 2) expect(machinePaths(holding(`"${homedir()}/a"`))).toEqual(['dist/a.js']);
  if (tmpdir().split('/').length > 2) expect(machinePaths(holding(`"${tmpdir()}/a"`))).toEqual(['dist/a.js']);
});
test.each(['migrate', 'release', 'scan'])('the build of %s looks before it says it is built', name => {
  const text = readFileSync(join(ROOT, 'packages', name, 'build.ts'), 'utf8');
  expect(text.indexOf('refuseMachinePaths(out)')).toBeGreaterThan(0);
  expect(text.indexOf('refuseMachinePaths(out)')).toBeLessThan(text.indexOf('console.log(`Built'));
});
