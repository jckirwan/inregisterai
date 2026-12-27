/**
 * Taking a brand or a scale step out through the door (record 0135): the maintainer only, never the default brand, never
 * while something uses it. A refused change writes nothing and does not move the version.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition, writtenSettings } from '@inregister/definition';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-take-out-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const snapshot = (): string =>
  readdirSync(tmp, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => `${join(entry.parentPath, entry.name)}\n${readFileSync(join(entry.parentPath, entry.name), 'base64')}`)
    .sort()
    .join('\n');

function refused(change: Change, maintainer = true): string {
  const files = snapshot();
  const version = registry.version;
  const answer = registry.register(change, { who: 'someone', maintainer });
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(registry.version).toBe(version);
  expect(snapshot()).toBe(files);
  return answer.problems.map(problem => `${problem.code}: ${problem.message}`).join('\n');
}

function accepted(change: Change): void {
  const answer = registry.register(change, { who: 'boss', maintainer: true });
  expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
  expect(answer.accepted).toBe(true);
}

/** A new brand "d", sent with every setting the default brand sets, so a test has one that nothing uses yet. */
const newBrand = (): Change => {
  const definition = loadDefinition(root);
  return { brands: { d: writtenSettings(definition.brands['a']!, definition.filled?.['a']) } };
};
const placedIn = (brand: string): Change => ({ cards: [{ name: 'in-brand', level: 'block', kind: 'composition', purpose: 'A part placed in one brand.', composition: [{ use: 'brand-section', props: { brand }, slots: { body: [] } }] } as never] });

/** A space step of the sample's own, with a value in the shared settings, so it can be added and taken out. */
const ADD: Change = { scales: { space: { steps: ['77'] } }, brands: { shared: { '--space-77': '20rem' } } };

describe('a brand', () => {
  test('only the maintainer may take one out (IR907)', () => {
    expect(refused({ remove: { brands: ['c'] } }, false)).toContain('IR907');
  });

  test('the default brand is never taken out (IR908)', () => {
    expect(refused({ remove: { brands: ['a'] } })).toContain('IR908');
  });

  test('one that is not there, or is set in the same change, is refused', () => {
    accepted(newBrand());
    expect(refused({ remove: { brands: ['z'] } })).toContain('There is no brand called "z"');
    expect(refused({ remove: { brands: ['c'] }, brands: { c: { '--color-action': '#123456' } } })).toContain('both sets and takes out');
  });

  test('one a part is placed in is refused, and the answer names where (IR909)', () => {
    accepted(newBrand());
    accepted(placedIn('d'));
    const said = refused({ remove: { brands: ['d'] } });
    expect(said).toContain('IR909');
    expect(said).toContain('in-brand.json');
    // Taking the use out in the same change lets the brand go.
    accepted({ removeCards: ['in-brand'], remove: { brands: ['d'] } });
  });

  test('one the sample shows is refused, pages and pictures named', () => {
    const said = refused({ remove: { brands: ['c'] } });
    expect(said).toContain('pages/landing.json');
    expect(said).toContain('image "logo"');
  });

  test('its files, its line in inregister.json and its place in the list go', () => {
    accepted(newBrand());
    accepted({ remove: { brands: ['d'] } });
    expect(existsSync(join(root, 'brands', 'd.css'))).toBe(false);
    expect(loadDefinition(root).manifest.brands).toEqual(['a', 'b', 'c']);
    expect(Object.keys(loadDefinition(root).manifest.brandNames)).not.toContain('d');
  });

  test('the files of its more contrast side go with it, and the side is not left behind', () => {
    accepted(newBrand());
    accepted({ 'more-contrast': { d: loadDefinition(root).sides!['more-contrast']!['a']! } });
    expect(existsSync(join(root, 'brands', 'd.more-contrast.css'))).toBe(true);
    expect(refused({ remove: { brands: ['d'] }, 'more-contrast': { d: { '--color-text': '#000000' } } })).toContain('both sets and takes out');
    accepted({ remove: { brands: ['d'] } });
    expect(readdirSync(join(root, 'brands')).filter(file => file.startsWith('d.'))).toEqual([]);
    expect(Object.keys(loadDefinition(root).sides?.['more-contrast'] ?? {})).not.toContain('d');
  });
});

describe('a scale step', () => {
  test('only the maintainer may take one out (IR907)', () => {
    accepted(ADD);
    expect(refused({ remove: { steps: { space: ['77'] } } }, false)).toContain('IR907');
  });

  test('one nothing uses goes, from the file and the scale', () => {
    accepted(ADD);
    accepted({ remove: { steps: { space: ['77'] } } });
    expect(loadDefinition(root).scales['space']?.steps.map(String)).not.toContain('77');
  });

  test('one a brand setting reads is refused and named (IR909)', () => {
    accepted(ADD);
    accepted({ brands: { shared: { '--palette-room': 'var(--space-77)' } } });
    const said = refused({ remove: { steps: { space: ['77'] } } });
    expect(said).toContain('IR909');
    expect(said).toContain('brands/shared.css: --palette-room');
  });

  test('one that is not there, or that would empty a scale, is refused', () => {
    expect(refused({ remove: { steps: { space: ['999'] } } })).toContain('IR900');
    expect(refused({ remove: { steps: { nothing: ['1'] } } })).toContain('There is no scale');
  });
});

describe('a change that adds a step and takes one out', () => {
  /** A step of "wash" and one of "fill": each scale asks a floor of a new step, so the door writes floors.json for both. */
  const inEach = (settings: Readonly<Record<string, string | null>>): NonNullable<Change['brands']> => ({ a: settings, b: settings, c: settings });
  const noWash = { '--wash-extra': null, '--wash-extra-text': null };
  const wash: Change = { scales: { wash: { steps: ['extra'] } }, brands: inEach({ '--wash-extra': 'var(--color-surface)', '--wash-extra-text': 'var(--color-text)' }) };
  const fill = { scales: { fill: { steps: ['data-9'] } }, settings: { '--data-9': 'var(--data-1)', '--data-9-text': 'var(--data-1-text)' } };

  test('saves what the check passed: the step added, the other gone, and the floors of each', () => {
    // The copy has no packages/ beside it, so a fresh load says each behaviour's code is missing (IR150), before and after.
    const errors = (one: Registry): string[] => one.problems.filter(problem => problem.severity === 'error').map(problem => `${problem.code} ${problem.where}`);
    const atStart = errors(registry);
    accepted(wash);
    accepted({ scales: fill.scales, brands: inEach({ ...fill.settings, ...noWash }), remove: { steps: { wash: ['extra'] } } });
    const loaded = loadDefinition(root);
    // What the running registry holds is what a fresh load of the folder gives.
    const again = new Registry(root);
    expect(errors(again)).toEqual(atStart);
    expect(loaded.scales['fill']?.steps.map(String)).toContain('data-9');
    expect(loaded.scales['wash']?.steps.map(String)).not.toContain('extra');
    const measured = loaded.floors.flatMap(floor => [floor.text, floor.on]);
    expect(measured).toContain('--data-9');
    expect(measured).toContain('--data-9-text');
    expect(measured).not.toContain('--wash-extra');
    expect(measured).not.toContain('--wash-extra-text');

    // And it is the same as taking the one out first and adding the other after.
    const tmp2 = mkdtempSync(join(tmpdir(), 'inregister-take-out-'));
    made.push(tmp2);
    for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp2, folder), { recursive: true });
    const apart = new Registry(join(tmp2, 'definition'));
    for (const change of [wash, { brands: inEach(noWash), remove: { steps: { wash: ['extra'] } } }, { scales: fill.scales, brands: inEach(fill.settings) }] as Change[]) {
      expect(apart.register(change, { maintainer: true }).problems.filter(problem => problem.severity === 'error')).toEqual([]);
    }
    const other = loadDefinition(join(tmp2, 'definition'));
    expect(loaded.scales).toEqual(other.scales);
    expect(loaded.floors).toEqual(other.floors);
    expect(loaded.brands).toEqual(other.brands);
    expect(loaded.sharedTokens).toEqual(other.sharedTokens);
  });
});
