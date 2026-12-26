import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { libraryFiles } from '../../release/src/library.ts';
import { heldKinds, loadDefinition, settingTakes, spanOf } from '../../definition/src/index.ts';
import type { Definition, OptionalSetting } from '../../definition/src/index.ts';
import { applyOverlay, check, unsafeBrandText } from '../src/index.ts';

// Without the sample's dark side (0130), so a value tried on brand a is measured once.
const { sides: _sides, ...definition } = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

/** The codes of one brand's values laid over brand A. */
const set = (values: Record<string, string>, on: Definition = definition) => check(applyOverlay(on, { brands: { a: values } }, 'test.json'));
const codes = (values: Record<string, string>) => set(values).map(problem => problem.code);

const withSettings = (more: Record<string, unknown>, libraryOptional?: string[]): Definition => ({
  ...definition,
  optionalSettings: { ...definition.optionalSettings, ...(more as Record<string, OptionalSetting>) },
  ...(libraryOptional === undefined ? {} : { libraryOptional }),
});

describe('IR536: a value of the wrong kind is refused', () => {
  test.each([
    ['--tip-arrow-size', '7px'],
    ['--halo-size', 'var(--shadow-low)'],
    ['--switch-thumb-shadow', '0 1px 3px #000000'],
    ['--halo-tint', '4px'],
    ['--button-min-width', '#123a63'],
    ['--button-min-width', '900px'],
    ['--avatar-border-width', '-1px'],
    ['--motion-quick', '12px'],
    ['--motion-quick', '30s'],
    ['--motion-ease', 'cubic-bezier(2, 0, 0, 1)'],
    ['--tab-weight', 'bold'],
    ['--heading-1-case', 'shouting'],
    ['--row-tint', '0.5'],
    ['--card-border-image', 'no-such-picture 30 stretch'],
    ['--font-display', '12px'],
  ])('%s: %s', (name, value) => {
    expect(codes({ [name]: value })).toContain('IR536');
  });

  test.each([
    ['--tip-arrow-size', 'var(--space-2)'],
    ['--halo-size', '0px'],
    ['--switch-thumb-shadow', 'var(--card-shadow)'],
    ['--dialog-shadow', 'var(--shadow-top)'],
    ['--button-min-width', 'calc(var(--space-6) + 1rem)'],
    ['--display-size', 'clamp(2rem, 6vw, 5rem)'],
    ['--card-hover-line', 'color-mix(in oklab, var(--color-text) 20%, transparent)'],
    ['--popover-width', 'fit-content'],
    ['--card-border-image', 'landscape 30 fill round'],
  ])('%s: %s is taken', (name, value) => {
    expect(codes({ [name]: value })).toEqual([]);
  });

  test('it says where, and what the setting takes', () => {
    const [problem] = set({ '--button-min-width': '#123a63' });
    expect(problem).toMatchObject({ code: 'IR536', where: 'brands/a.css: --button-min-width' });
    expect(problem?.message).toContain('a length from 0px to 480px');
  });

  test('a setting with a rule of its own is said once, by that rule', () => {
    expect(codes({ '--required-mark': '*' })).toEqual(['IR532']);
  });

  test('every default is of its own kind in every brand', () => {
    const wrong = Object.entries(definition.optionalSettings).flatMap(([name, setting]) => {
      // The default is always taken, so it is read here as a value a brand wrote, against a setting with no default.
      const rules = heldKinds(definition).get(name) ?? [];
      return Object.entries(definition.brands).filter(([, tokens]) => setting.default !== 'initial' && !rules.every(rule => settingTakes(rule, setting.default, definition, tokens))).map(([id]) => `${id} ${name}: ${setting.default}`);
    });
    expect(wrong.filter(line => !KEPT_BY_DEFAULT.test(line))).toEqual([]);
  });
});

/** Defaults that are not a value of the kind by design: a word that means "nothing here", or a shadow of the product's own. */
const KEPT_BY_DEFAULT = / --(card-border-image|title-fill): none| --card-hover-shadow: 0 8px/;

describe('IR537: a setting says what it takes', () => {
  const told = (on: Definition) => check(on).filter(problem => problem.code === 'IR537');
  const entry = { purpose: 'A test.', default: '0px' };

  test.each([
    ['no kind', entry],
    ['a kind that is not one', { ...entry, kind: 'text' }],
    ['a measured kind with no least and most', { ...entry, kind: 'length' }],
    ['a shadow with no scale', { ...entry, kind: 'shadow' }],
    ['a scale that is not one', { ...entry, kind: 'length', scale: 'nothing' }],
    ['a keyword with no words', { ...entry, kind: 'keyword' }],
  ])('%s', (_name, setting) => {
    expect(told(withSettings({ '--free-look': setting })).map(problem => problem.where)).toEqual(['brands/optional.json: --free-look']);
  });

  test('a released library from before kinds is left alone', () => {
    expect(told(withSettings({ '--free-look': entry }, ['--free-look']))).toEqual([]);
  });

  test('every setting of the sample says its kind', () => {
    expect(told(definition)).toEqual([]);
  });
});

describe('the grammar behind the kinds', () => {
  test('a length is read with its sums, at the smallest and largest screen', () => {
    expect(spanOf('calc(1rem + 2px)')).toEqual({ low: 18, high: 18, length: true });
    expect(spanOf('max(50vw, 32rem)')).toEqual({ low: 512, high: 1920, length: true });
    expect(spanOf('1px 2px')).toBeUndefined();
    expect(spanOf('var(--space-1)')).toBeUndefined();
  });

  test('a gradient passes the door only for a gradient setting, and only of colours', () => {
    const fill = 'linear-gradient(to right, #123a63, var(--color-action) 80%)';
    expect(unsafeBrandText('--title-fill', fill, 'gradient')).toBeUndefined();
    expect(unsafeBrandText('--title-fill', fill, 'colour')).toBeDefined();
    expect(unsafeBrandText('--title-fill', 'linear-gradient(red, url(x))', 'gradient')).toBeDefined();
  });

  test('IR505: a title drawn in a gradient is readable at every colour', () => {
    const problems = set({ '--title-fill': 'linear-gradient(to right, #123a63, #f3eb80)', '--title-fill-ink': 'transparent' });
    expect(problems.map(problem => problem.code)).toEqual(['IR505']);
  });
});

describe('a scale says what its steps take', () => {
  const told = (on: Definition) => check(on).filter(problem => problem.code === 'IR537');
  const scale = { purpose: 'A test.', steps: ['one'], reads: '--test-{step}' };
  const withScale = (more: Record<string, unknown>): Definition => ({ ...definition, scales: { ...definition.scales, test: { ...scale, ...more } as never } });

  test('every scale of the sample says it', () => {
    expect(Object.entries(definition.scales).filter(([, one]) => one.kind === undefined)).toEqual([]);
  });

  test.each([
    ['no kind', {}],
    ['a kind that is not one', { kind: 'text' }],
    ['a measured kind with no least and most', { kind: 'length' }],
  ])('%s', (_name, more) => {
    expect(told(withScale(more)).map(problem => problem.where)).toEqual(['brands/scales.json: test']);
  });

  test('an optional setting a scale reads does not say it a second time', () => {
    const twice = withSettings({ '--space-4': { purpose: 'A test.', default: '20px', kind: 'colour' } });
    expect(told(twice).map(problem => problem.where)).toEqual(['brands/optional.json: --space-4']);
  });

  test.each([
    ['--shadow-low', 'banana'],
    ['--shadow-low', 'var(--color-text)'],
    ['--ring-thin', '2px'],
    ['--radius-card', '#000000'],
    ['--font-body', '12px'],
    ['--color-muted', '4px'],
    ['--button-secondary-surface', '4px'],
    ['--data-1-text', 'banana'],
    ['--wash-muted-text', 'banana'],
    ['--heading-size', 'banana'],
    ['--radius-card', 'var(--nothing, banana)'],
  ])('%s: %s is refused', (name, value) => {
    expect(codes({ [name]: value })).toContain('IR536');
  });

  test.each([
    ['--shadow-low', 'none'],
    ['--shadow-low', 'inset 0 0 0 1px var(--color-line), 0 2px 8px -2px rgb(0 0 0 / 0.2)'],
    ['--radius-card', '0'],
  ])('%s: %s is taken', (name, value) => {
    expect(codes({ [name]: value })).toEqual([]);
  });

  test.each([
    ['--ratio-square', '16 / 9'],
    ['--measure-narrow', 'none'],
    ['--media-full', '100%'],
    ['--panel-height-fit', 'auto'],
  ])('the shared word or amount %s: %s is taken', (name, value) => {
    expect(check({ ...definition, sharedTokens: { ...definition.sharedTokens, [name]: value } }).filter(problem => problem.code === 'IR536')).toEqual([]);
  });
});

describe('a site on a library from before kinds', () => {
  test('still loads, and nothing is refused for having no kind', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'inregister-old-'));
    try {
      const unkinded = (content: string): string =>
        JSON.stringify(JSON.parse(content), (key, value: unknown) => (['kind', 'least', 'most'].includes(key) ? undefined : value));
      for (const file of libraryFiles(definition, '')) {
        const at = join(tmp, file.path);
        mkdirSync(dirname(at), { recursive: true });
        const old = /brands\/(scales|optional)\.json$/.test(file.path);
        writeFileSync(at, old ? unkinded(String(file.content)) : file.content);
      }
      const site = join(tmp, 'site');
      mkdirSync(join(site, 'brands'), { recursive: true });
      mkdirSync(join(site, 'words'), { recursive: true });
      writeFileSync(join(site, 'inregister.json'), JSON.stringify({ name: 'p', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: join(tmp, 'library') }));
      cpSync(join(definition.root, 'brands', 'a.css'), join(site, 'brands', 'a.css'));
      writeFileSync(join(site, 'words', 'en.json'), '{}\n');
      expect(check(loadDefinition(site)).filter(problem => problem.code === 'IR537' || problem.code === 'IR536')).toEqual([]);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
