import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdirSync, mkdtempSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { libraryFiles, requiredSettings } from '../../release/src/library.ts';
import { BASE_CONFIG, NEUTRAL_BRAND, heldKinds, loadDefinition, parseTokens, settingTakes, spanOf } from '../../definition/src/index.ts';
import type { Definition, OptionalSetting } from '../../definition/src/index.ts';
import { applyOverlay, check, unsafeBrandText } from '../src/index.ts';
import { WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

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
        if (/brands\/kinds\.json$/.test(file.path)) continue;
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

describe('a setting every brand sets says its kind too', () => {
  const styles = readFileSync(join(import.meta.dir, '..', '..', 'web', 'src', 'styles.css'), 'utf8');
  /** Every setting the product reads: what its own brand and shared file set, and what its atoms, stylesheet and samples read. */
  const read = [
    ...new Set([
      ...Object.keys(parseTokens(NEUTRAL_BRAND.css).tokens),
      ...Object.keys(BASE_CONFIG.sharedTokens),
      ...requiredSettings(definition, styles),
      ...Object.values(definition.brands).flatMap(tokens => Object.keys(tokens)),
      ...Object.keys(definition.sharedTokens),
    ]),
  ].filter(name => !name.startsWith('--palette-'));

  // A setting added to the product with no kind fails here. Give it a scale, a default in optional.json, or a line in kinds.json.
  test('every setting the product reads is held', () => {
    const held = heldKinds(definition);
    expect(read.filter(name => !held.has(name))).toEqual([]);
  });

  test.each(Object.keys(BASE_CONFIG.kinds))('%s refuses banana', name => {
    const refusals = set({ [name]: 'banana' }).filter(problem => problem.where === `brands/a.css: ${name}`);
    // A text size is told by the rule for the least size of text (IR512), which is said in place of IR536.
    expect(refusals.map(problem => problem.code)).toEqual([expect.stringMatching(/^IR(536|512)$/)]);
  });

  test.each([
    ['--card-shadow', 'none'],
    ['--card-shadow', '0 1px 2px rgb(0 0 0 / 0.2)'],
    ['--color-scheme', 'light dark'],
    ['--color-line', 'color-mix(in srgb, var(--color-text) 20%, transparent)'],
    ['--button-size', 'clamp(14px, 2vw, 18px)'],
    ['--scroll-max', 'none'],
    ['--heading-style', 'italic'],
    ['--heading-weight', 'bold'],
    ['--button-tracking', '0'],
  ])('%s: %s is taken', (name, value) => {
    expect(codes({ [name]: value })).not.toContain('IR536');
  });

  test.each([
    ['--card-shadow', 'var(--color-text)'],
    ['--rule-width', '900px'],
    ['--dialog-backdrop-cover', '0.6'],
    ['--color-line', 'var(--palette-nothing, 12px)'],
  ])('%s: %s is refused', (name, value) => {
    expect(codes({ [name]: value })).toContain('IR536');
  });

  test('the raw values are free, and held where a setting uses them', () => {
    expect(codes({ '--palette-mist': 'banana' })).toContain('IR536');
  });

  const told = (on: Definition) => check(on).filter(problem => problem.code === 'IR537');

  test('a kind that is not whole is refused', () => {
    expect(told({ ...definition, settingKinds: { ...definition.settingKinds, '--rule-width': { kind: 'length' } } })).toMatchObject([{ where: 'brands/kinds.json: --rule-width' }]);
  });

  test('a kind a scale or an optional entry already says is refused', () => {
    const twice = (name: string) => told({ ...definition, settingKinds: { ...definition.settingKinds, [name]: { kind: 'colour' } } }).map(problem => problem.where);
    expect(twice('--space-2')).toEqual(['brands/kinds.json: --space-2']);
    expect(twice('--tip-arrow-size')).toEqual(['brands/kinds.json: --tip-arrow-size']);
  });
});

describe('a setting of a site\'s own, which the product never reads', () => {
  const site = (kinds?: Record<string, unknown>): Definition => {
    const tmp = mkdtempSync(join(tmpdir(), 'inregister-own-'));
    for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(definition.root, '..', folder), join(tmp, folder), { recursive: true });
    const root = join(tmp, 'definition');
    for (const id of definition.manifest.brands) {
      const at = join(root, 'brands', `${id}.css`);
      writeFileSync(at, `${readFileSync(at, 'utf8')}\n--site-mood: banana;\n`);
    }
    if (kinds !== undefined) writeFileSync(join(root, 'brands', 'kinds.json'), JSON.stringify(kinds));
    const loaded = loadDefinition(root);
    rmSync(tmp, { recursive: true, force: true });
    return loaded;
  };

  test('stays free', () => {
    expect(check(site()).filter(problem => problem.code === 'IR536' || problem.code === 'IR537')).toEqual([]);
  });

  test('is held once the site gives it a kind in its own brands/kinds.json', () => {
    expect(check(site({ '--site-mood': { kind: 'colour' } })).map(problem => problem.code)).toContain('IR536');
  });

  test('a site cannot loosen a kind the product gives', () => {
    const loaded = site({ '--rule-width': { kind: 'font' } });
    expect(loaded.settingKinds?.['--rule-width']?.kind).toBe('length');
    expect(loaded.loadProblems.join(' ')).toContain('--rule-width');
  });
});
