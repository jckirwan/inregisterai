import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addedSteps, expandSchema, loadDefinition, mergeScales, renameSteps, resolveScales, shortenSchema } from '../src/index.ts';
import type { ScaleFile } from '../src/index.ts';

const BASE: ScaleFile = { scales: { space: { purpose: 'Room.', steps: [0, 1, 2], reads: '--space-{step}', ramp: true, css: { gap: 'gap' } } } };

describe('scale shorthand', () => {
  test('"scale:space" names a scale and the loader fills in its steps', () => {
    const named = expandSchema('scale:space');
    expect(named).toEqual({ scale: 'space' });
    expect(resolveScales(named, BASE.scales)).toEqual({ scale: 'space', enum: [0, 1, 2] });
  });

  test('inside a card\'s settings it is found at any depth', () => {
    const card = expandSchema({ 'gap?': 'scale:space', inner: { 'pad?': 'scale:space' } });
    const filled = resolveScales(card, BASE.scales);
    expect(filled.properties?.['gap']?.enum).toEqual([0, 1, 2]);
    expect(filled.properties?.['inner']?.properties?.['pad']?.enum).toEqual([0, 1, 2]);
  });

  test('a scale that does not exist is left without steps', () => {
    expect(resolveScales({ scale: 'nope' }, BASE.scales)).toEqual({ scale: 'nope' });
  });

  test('the formatter writes the shorthand back, with or without the steps', () => {
    expect(shortenSchema({ scale: 'space', enum: [0, 1, 2] })).toBe('scale:space');
    const long = resolveScales(expandSchema({ 'gap?': 'scale:space', 'push?': 'none | last-down' }), BASE.scales);
    expect(shortenSchema(long)).toEqual({ 'gap?': 'scale:space', 'push?': 'none | last-down' });
  });
});

describe('merging a customer\'s scales', () => {
  test('a step the customer adds goes on the end of the product\'s steps', () => {
    const merged = mergeScales(BASE, { scales: { space: { purpose: '', steps: [2, 3], reads: '' } } });
    expect(merged.scales['space']?.steps).toEqual([0, 1, 2, 3]);
    expect(merged.scales['space']?.reads).toBe('--space-{step}');
  });

  const SIZE: ScaleFile = { scales: { size: { purpose: 'Words.', steps: ['small', 'body', 'lede', 'title'], reads: '--text-{step}', ramp: true } } };

  test('a step placed after another goes straight after it, so a value between two steps keeps the scale growing', () => {
    const problems: string[] = [];
    const merged = mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['body-plus', 'huge'], after: { 'body-plus': 'body' } } } }, problems);
    expect(merged.scales['size']?.steps).toEqual(['small', 'body', 'body-plus', 'lede', 'title', 'huge']);
    expect(problems).toEqual([]);
  });

  test('a step placed before the first step goes under it, and two keep the order they are written in', () => {
    const problems: string[] = [];
    const merged = mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['micro', 'mini', 'wide'], before: { micro: 'small', mini: 'small' }, after: { wide: 'small' } } } }, problems);
    const steps = merged.scales['size']?.steps ?? [];
    expect(steps.slice(0, 4)).toEqual(['micro', 'mini', 'small', 'wide']);
    expect(problems).toEqual([]);
  });

  test('a place before a step the product has, or before one that is not there, is said', () => {
    const problems: string[] = [];
    mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['odd', 'both'], before: { odd: 'nope', body: 'small', both: 'small' }, after: { both: 'body' } } } }, problems);
    expect(problems.length).toBe(3);
  });

  test('two steps placed after the same step keep the order they are written in, and a step may follow one just added', () => {
    const merged = mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['body-plus', 'body-plus-2', 'lede-plus'], after: { 'body-plus': 'body', 'body-plus-2': 'body', 'lede-plus': 'lede' } } } });
    expect(merged.scales['size']?.steps).toEqual(['small', 'body', 'body-plus', 'body-plus-2', 'lede', 'lede-plus', 'title']);
    const chained = mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['body-plus', 'body-plus-more'], after: { 'body-plus': 'body', 'body-plus-more': 'body-plus' } } } });
    expect(chained.scales['size']?.steps).toEqual(['small', 'body', 'body-plus', 'body-plus-more', 'lede', 'title']);
  });

  test('a space step between two numbers is named from the step it follows', () => {
    const merged = mergeScales(BASE, { scales: { space: { purpose: '', reads: '', steps: ['1-half'], after: { '1-half': 1 } } } });
    expect(merged.scales['space']?.steps).toEqual([0, 1, '1-half', 2]);
  });

  test('a place the scale cannot follow is said, and the step goes on the end', () => {
    const problems: string[] = [];
    const merged = mergeScales(SIZE, { scales: { size: { purpose: '', reads: '', steps: ['odd'], after: { odd: 'nope', body: 'small', stray: 'body' } } } }, problems);
    expect(merged.scales['size']?.steps).toEqual(['small', 'body', 'lede', 'title', 'odd']);
    expect(problems).toHaveLength(3);
    expect(problems.join('\n')).toContain('"body" is a step the product already has');
    expect(problems.join('\n')).toContain('"stray" is not in its "steps"');
    expect(problems.join('\n')).toContain('"nope", which is not a step of the scale');
  });
});

describe('renaming old steps', () => {
  const renames = [{ block: 'stack', setting: 'gap', old: { small: 2 } }];
  test('an old name on the right block becomes its step, anywhere in the card', () => {
    const card = { composition: [{ use: 'stack', props: { gap: 'small' }, slots: { items: [{ use: 'stack', props: { gap: 'small' } }, { use: 'row', props: { gap: 'small' } }] } }] };
    const top = renameSteps(card, renames).composition[0] as { props: { gap: unknown }; slots: { items: { props: { gap: unknown } }[] } };
    expect(top.props.gap).toBe(2);
    expect(top.slots.items[0]?.props.gap).toBe(2);
    expect(top.slots.items[1]?.props.gap).toBe('small');
  });
});

describe('a site\'s own steps (#152)', () => {
  test('the steps a customer adds over the base, and every step of a scale only the customer has', () => {
    const own: ScaleFile = { scales: { space: { purpose: '', reads: '', steps: [1, '1-half'] }, corner: { purpose: 'Corners.', reads: '--corner-{step}', steps: ['soft'] } } };
    expect(addedSteps(BASE, own)).toEqual({ space: ['1-half'], corner: ['soft'] });
    expect(addedSteps(BASE, { scales: {} })).toEqual({});
  });

  test('the loader says which steps are the site\'s only when there is a library; without one the definition is the product', () => {
    const at = mkdtempSync(join(tmpdir(), 'site-steps-'));
    try {
      const put = (path: string, value: unknown): void => {
        mkdirSync(join(at, path, '..'), { recursive: true });
        writeFileSync(join(at, path), typeof value === 'string' ? value : JSON.stringify(value));
      };
      put('library/library.json', { version: '0.0.0' });
      put('library/brands/scales.json', BASE);
      put('site/inregister.json', { name: 'A site', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../library' });
      put('site/brands/site.css', '--space-0: 0;\n--space-1: 4px;\n--space-1-half: 6px;\n--space-2: 8px;\n');
      put('site/brands/scales.json', { scales: { space: { purpose: '', reads: '', steps: ['1-half'], after: { '1-half': 1 } } } });
      const site = loadDefinition(join(at, 'site'));
      expect(site.scales['space']?.steps).toEqual([0, 1, '1-half', 2]);
      expect(site.siteSteps).toEqual({ space: ['1-half'] });
      put('site/inregister.json', { name: 'A site', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'] });
      expect(loadDefinition(join(at, 'site')).siteSteps).toEqual({});
    } finally {
      rmSync(at, { recursive: true, force: true });
    }
  });
});
