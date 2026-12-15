import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dir, '..', 'src');
const SCAN = join(import.meta.dir, '..', '..', 'scan');

function filesUnder(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? filesUnder(join(folder, e.name)) : [join(folder, e.name)]));
}

describe('the scanner and this package stay apart', () => {
  test('the scanner never names or links to the migrate package', () => {
    const offenders = [...filesUnder(join(SCAN, 'src')), join(SCAN, 'README.md')].filter(f => /migrate/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
  test('this package reads the scanner only through findings.json, never by import', () => {
    const offenders = filesUnder(HERE).filter(f => /from ['"][^'"]*(scan\/src|@inregister\/scan|@inregisterai\/scan)/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
  test('this package carries no copy of the check rules: it imports check and never writes an IR code', () => {
    const offenders = filesUnder(HERE).filter(f => /['"`]IR\d{3}/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('only capture reads a running site', () => {
  const CAPTURE = join(HERE, 'capture');
  const outside = (): string[] => filesUnder(HERE).filter(f => !f.startsWith(`${CAPTURE}/`));
  test('draft, fix and verify never load a browser: no file outside capture/ imports one', () => {
    const offenders = outside().filter(f => /from ['"](playwright|playwright-core|puppeteer)[^'"]*['"]|import\(\s*['"](playwright|puppeteer)/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
  test('draft, fix and verify never import capture; the command line loads it only when it is asked for', () => {
    const offenders = outside().filter(f => /from ['"][^'"]*capture\//.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
    const cli = readFileSync(join(HERE, 'cli.ts'), 'utf8');
    expect(cli).toMatch(/if \(command === 'capture'\) \{\s*\/\/[^\n]*\n\s*[^\n]*\n\s*let capture[^\n]*\n\s*try \{\s*capture = await import\('\.\/capture\/cli\.ts'\);/);
    expect(readFileSync(join(HERE, 'index.ts'), 'utf8')).not.toMatch(/capture/);
  });
  test('capture never reads the scanned project: it does not import the project reader beyond its error type and library folder', () => {
    const imports = filesUnder(CAPTURE).flatMap(f => [...readFileSync(f, 'utf8').matchAll(/import \{([^}]*)\} from '\.\.\/project\.ts'/g)].map(m => (m[1] ?? '').split(',').map(s => s.trim())));
    expect(imports.flat().filter(name => name !== 'ProjectError' && name !== 'libraryFolder')).toEqual([]);
  });
  test('nothing a site installs depends on a browser driver', () => {
    const shipped = [join(import.meta.dir, '..', '..', 'web', 'package.json'), join(import.meta.dir, '..', 'package.json')];
    for (const file of shipped) {
      const pkg = JSON.parse(readFileSync(file, 'utf8')) as { dependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
      expect(Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).filter(name => /playwright|puppeteer/.test(name))).toEqual([]);
    }
    const release = filesUnder(join(import.meta.dir, '..', '..', 'release', 'src')).filter(f => /playwright|puppeteer/.test(readFileSync(f, 'utf8')));
    expect(release).toEqual([]);
  });
});

describe('the three layers never lean on this package', () => {
  test('no package of the product imports the migrate package', () => {
    const packages = join(import.meta.dir, '..', '..');
    const layers = readdirSync(packages).filter(name => name !== 'migrate' && name !== 'scan');
    const offenders = layers
      .flatMap(name => filesUnder(join(packages, name, 'src')))
      .filter(f => /from ['"][^'"]*(@inregister\/migrate|@inregisterai\/migrate|\/migrate\/src)['"]/.test(readFileSync(f, 'utf8')));
    expect(layers.length).toBeGreaterThan(3);
    expect(offenders).toEqual([]);
  });
});
