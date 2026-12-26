import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..');
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8');
const sources = (folder: string): string[] =>
  readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.ts')).map(file => read(folder, file));

/** The public site says how many there are of each. A number that is out of date is a false claim, in every language. */
test('the numbers the landing page gives are true', () => {
  const rules = new Set(sources('packages/check/src').flatMap(source => source.match(/'IR\d{3}'/g) ?? [])).size;
  const pairs = (JSON.parse(read('packages/definition/base', 'brands', 'floors.json')) as { kind?: string }[]).filter(floor => (floor.kind ?? 'text') === 'text').length;
  const atoms = readdirSync(join(ROOT, 'definition', 'atoms')).filter(file => file.endsWith('.json')).length;
  const behaviours = readdirSync(join(ROOT, 'definition', 'behaviours')).filter(file => file.endsWith('.json')).length;
  const scanned = readdirSync(join(ROOT, 'apps', 'messy-app', 'src'), { recursive: true, encoding: 'utf8' }).filter(file => /\.(tsx?|css)$/.test(file)).length;
  for (const language of ['en', 'es', 'fr']) {
    const page = read('definition', 'content', `landing.${language}.json`);
    const said = (words: RegExp): number => Number(page.match(words)?.[1] ?? Number.NaN);
    expect(said(/(\d+) (?:pairs|pares|paires) /)).toBe(pairs);
    expect(said(/(\d+) (?:blocks|bloques|blocs), /)).toBe(atoms);
    const least = said(/(?:more than|más de|plus de) (\d+) (?:rules|reglas|règles)/);
    expect(said(/(\d+) (?:atoms|átomos|atomes) \|/)).toBe(atoms);
    expect(said(/(\d+) (?:behaviours|comportamientos|comportements) \|/)).toBe(behaviours);
    expect(said(/(\d+) (?:files|archivos|fichiers), /)).toBe(scanned);
    expect(rules).toBeGreaterThan(least);
    expect(rules - least).toBeLessThan(20);
  }
});
