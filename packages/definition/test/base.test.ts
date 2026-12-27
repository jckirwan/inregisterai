/**
 * The product's base config and the neutral brand (0132): where the base stops and a definition starts, a definition in
 * the old layout with whole base files of its own, and an empty definition on a release with only the neutral brand.
 */
import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { check } from '../../check/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { SIDE_NAMES, sideFile, BASE_CONFIG, NEUTRAL_BRAND, loadDefinition, parseTokens } from '../src/index.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const BASE = join(ROOT, 'packages', 'definition', 'base', 'brands');
const FILES = ['floors.json', 'kinds.json', 'optional.json', 'scales.json', 'shared.css'];
const made: string[] = [];
afterAll(() => made.forEach(folder => rmSync(folder, { recursive: true, force: true })));

const temp = (): string => {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-base-'));
  made.push(folder);
  return folder;
};
const put = (file: string, text: string): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
/** The sample, copied as getting started copies it, with what it registers from beside it. */
function sample(): string {
  const tmp = temp();
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The sample's behaviour cards name their code in packages/.
  symlinkSync(join(ROOT, 'packages'), join(tmp, 'packages'));
  return join(tmp, 'definition');
}
/** The sample release's library, and a definition on it with the neutral brand and nothing else. */
function onRelease(): { folder: string; library: string } {
  const tmp = temp();
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) put(join(tmp, file.path), String(file.content));
  const folder = join(tmp, 'empty');
  put(join(folder, 'inregister.json'), JSON.stringify({ name: 'Empty', brands: ['neutral'], defaultBrand: 'neutral', brandNames: { neutral: 'Neutral' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: relative(folder, join(tmp, 'library')) }));
  put(join(folder, 'brands', 'neutral.css'), readFileSync(join(tmp, 'library', 'brands', 'neutral.css'), 'utf8'));
  put(join(folder, 'words', 'en.json'), '{}\n');
  return { folder, library: join(tmp, 'library') };
}

describe('the base config', () => {
  test('is in the product, and the sample keeps only its own brands', () => {
    expect(readdirSync(BASE).sort()).toEqual([...FILES, 'neutral.css'].sort());
    expect(readdirSync(join(ROOT, 'definition', 'brands')).sort()).toEqual(['a.css', 'a.dark.css', 'a.dark.more-contrast.css', 'a.more-contrast.css', 'b.css', 'c.css', 'shared.css']);
    // Its one shared setting is its own: the code font it registers a file for.
    expect(parseTokens(readFileSync(join(ROOT, 'definition', 'brands', 'shared.css'), 'utf8')).tokens).toEqual({ '--font-code': '"JetBrains Mono", ui-monospace, monospace' });
    expect(BASE_CONFIG.sharedTokens['--font-code']).toBe('ui-monospace, monospace');
  });

  test('stands under a definition built on no library, with no file of its own', () => {
    const definition = loadDefinition(join(ROOT, 'definition'));
    expect(definition.sharedTokens).toEqual({ ...BASE_CONFIG.sharedTokens, '--font-code': '"JetBrains Mono", ui-monospace, monospace' });
    expect(definition.floors).toEqual(BASE_CONFIG.floors);
    expect(definition.optionalSettings).toEqual(BASE_CONFIG.optionalSettings);
    expect(Object.keys(definition.scales)).toEqual(Object.keys(BASE_CONFIG.scales.scales));
    expect(definition.loadProblems).toEqual([]);
  });

  test('is what a release copies, whatever the definition it is built from adds', () => {
    const root = sample();
    put(join(root, 'brands', 'shared.css'), '--space-9: 200px;\n');
    put(join(root, 'brands', 'scales.json'), JSON.stringify({ scales: { space: { steps: [9] } } }));
    const files = Object.fromEntries(libraryFiles(loadDefinition(root), '').map(file => [file.path, file.content]));
    expect(JSON.parse(String(files['library/brands/scales.json'])).scales).toEqual(BASE_CONFIG.scales.scales);
    expect(parseTokens(String(files['library/brands/shared.css'])).tokens).toEqual(BASE_CONFIG.sharedTokens);
    expect(JSON.parse(String(files['library/brands/optional.json']))).toEqual(BASE_CONFIG.optionalSettings);
    expect(files['library/brands/neutral.css']).toBe(NEUTRAL_BRAND.css);
  });
});

describe('a definition written before the base moved', () => {
  test('with whole base files of its own loads the same, and passes', () => {
    const root = sample();
    for (const file of FILES) cpSync(join(BASE, file), join(root, 'brands', file));
    // The old shared file named the code font itself.
    writeFileSync(join(root, 'brands', 'shared.css'), readFileSync(join(BASE, 'shared.css'), 'utf8').replace('--font-code: ui-monospace', '--font-code: "JetBrains Mono", ui-monospace'));
    const old = loadDefinition(root);
    const now = loadDefinition(join(ROOT, 'definition'));
    expect(old.floors).toEqual(now.floors);
    expect(old.scales).toEqual(now.scales);
    expect(old.renames).toEqual(now.renames);
    expect(old.sharedTokens).toEqual(now.sharedTokens);
    expect(check(old)).toEqual([]);
  });

  test('keeps the order of a scale it holds whole, and its own shared value', () => {
    const root = sample();
    const whole = BASE_CONFIG.scales.scales['space']!;
    const steps = [0, 1, '1-5', 2, 'snug', ...whole.steps.slice(4)];
    put(join(root, 'brands', 'scales.json'), JSON.stringify({ scales: { space: { ...whole, steps } } }));
    put(join(root, 'brands', 'shared.css'), '--space-0: 0px;\n--dot-size: 12px;\n');
    const definition = loadDefinition(root);
    expect(definition.scales['space']!.steps).toEqual(steps);
    expect(definition.sharedTokens['--dot-size']).toBe('12px');
  });

  test('that leaves a brand short of a base setting is refused in words, with a fix', () => {
    const root = sample();
    for (const file of FILES) cpSync(join(BASE, file), join(root, 'brands', file));
    const brand = join(root, 'brands', 'a.css');
    writeFileSync(brand, readFileSync(brand, 'utf8').replace(/^--tip-text:.*$/m, ''));
    const problems = check(loadDefinition(root)).filter(problem => problem.severity === 'error');
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every(problem => problem.message.includes('--tip-text') && problem.fix !== '')).toBe(true);
  });
});

describe('the neutral brand', () => {
  test('alone on a release is a whole definition that passes every rule', () => {
    const { folder } = onRelease();
    const definition = loadDefinition(folder);
    expect(check(definition)).toEqual([]);
    expect(definition.requiredSettings.filter(name => definition.brands['neutral']![name] === undefined)).toEqual([]);
  });

  test('passes the sample atoms and floors too', () => {
    const root = sample();
    const manifest = JSON.parse(readFileSync(join(root, 'inregister.json'), 'utf8'));
    put(join(root, 'inregister.json'), JSON.stringify({ ...manifest, brands: ['neutral'], defaultBrand: 'neutral', brandNames: { neutral: 'Neutral' } }));
    put(join(root, 'brands', 'neutral.css'), NEUTRAL_BRAND.css);
    // A side goes with its brand (0130).
    for (const side of SIDE_NAMES) rmSync(join(root, 'brands', sideFile('a', side)));
    // The sample's own pages and logo name its brands a, b and c, which this leaves out. Nothing else is wrong.
    expect(check(loadDefinition(root)).filter(problem => !['IR115', 'IR823'].includes(problem.code))).toEqual([]);
  });

  test('sits beside the sample brands, so a definition may hold it with brands of its own', () => {
    const root = sample();
    const manifest = JSON.parse(readFileSync(join(root, 'inregister.json'), 'utf8'));
    put(join(root, 'inregister.json'), JSON.stringify({ ...manifest, brands: ['a', 'b', 'c', 'neutral'], brandNames: { ...manifest.brandNames, neutral: 'Neutral' } }));
    put(join(root, 'brands', 'neutral.css'), NEUTRAL_BRAND.css);
    expect(check(loadDefinition(root)).filter(problem => problem.severity === 'error')).toEqual([]);
  });

  test('names no font file and fetches nothing', () => {
    expect(NEUTRAL_BRAND.css).not.toMatch(/url\(|https?:|@import|"/);
    expect(Object.values(BASE_CONFIG.sharedTokens).join(' ')).not.toMatch(/url\(|https?:|"/);
    expect(existsSync(join(ROOT, 'packages', 'definition', 'base', 'assets'))).toBe(false);
  });
});
