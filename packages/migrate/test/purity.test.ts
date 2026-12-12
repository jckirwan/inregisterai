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
