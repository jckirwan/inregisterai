import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition, withSide } from '@inregister/definition';
import { check } from '../src/index.ts';
import { ROOT, SAMPLE, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import type { Definition } from '@inregister/definition';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The sample with brand `b` given a dark side, on top of what it has. */
const dark = (settings: Readonly<Record<string, string>>, brand = 'b') =>
  checkWith(d => {
    const sides = ((d as Mutable<Definition>).sides ??= {}) as Record<string, Record<string, Record<string, string>>>;
    (sides['dark'] ??= {})[brand] = { '--color-scheme': 'dark', ...settings };
  });

describe('a brand may have a dark side (0130)', () => {
  test('a side file is read beside its brand, and is not a brand', () => {
    const folder = mkdtempSync(join(tmpdir(), 'sides-'));
    try {
      cpSync(join(ROOT, 'definition'), folder, { recursive: true });
      writeFileSync(join(folder, 'brands', 'b.dark.css'), '--color-scheme: dark;\n--color-surface: #000000;\n');
      writeFileSync(join(folder, 'brands', 'z.dark.css'), '--color-scheme: dark;\n');
      const loaded = loadDefinition(folder);
      expect(loaded.sides?.dark?.['b']).toEqual({ '--color-scheme': 'dark', '--color-surface': '#000000' });
      expect(loaded.manifest.brands).toEqual(SAMPLE.manifest.brands);
      expect(withSide(loaded, 'b', 'dark').brands['b']?.['--color-surface']).toBe('#000000');
      expect(withSide(loaded, 'b', 'dark').brands['b']?.['--color-text']).toBe(SAMPLE.brands['b']?.['--color-text'] ?? '');
      expect(check(loaded).filter(one => one.code === 'IR538').map(one => one.where)).toEqual(['brands/z.dark.css']);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  test('the sample has one on brand a, and it passes', () => {
    expect(SAMPLE.sides?.dark?.['a']?.['--color-scheme']).toBe('dark');
    expect(codes(check(SAMPLE))).toEqual([]);
  });

  test('IR538: a side of a brand that does not exist', () => {
    expect(codes(dark({}, 'z'))).toEqual(['IR538']);
  });

  test('IR539: a setting its brand does not have, or a raw value not named --palette-', () => {
    expect(codes(dark({ '--color-nope': '#000000' }))).toEqual(['IR539']);
    expect(codes(dark({ '--palette-night': '#000000' }))).toEqual([]);
  });

  test('IR536: a colour written as something else is refused as on the brand itself', () => {
    const found = dark({ '--color-line': '4px' }).filter(one => one.severity === 'error');
    expect(found.map(one => one.code)).toEqual(['IR536']);
  });

  test('IR540: a size, a font, a motion time or a print ink is refused', () => {
    for (const [name, value] of [['--heading-size', '40px'], ['--font-body', 'serif'], ['--motion-quick', '1ms'], ['--print-ink', '#000000']] as const) {
      const found = dark({ [name]: value }).filter(one => one.severity === 'error');
      expect(found.map(one => `${name} ${one.code}`)).toContain(`${name} IR540`);
      expect(found.find(one => one.code === 'IR540')?.where).toBe(`brands/b.dark.css: ${name}`);
    }
    expect(codes(dark({ '--shadow-low': '0 1px 2px rgb(0 0 0 / 0.6)', '--card-shadow': 'var(--shadow-raised)' }))).toEqual([]);
  });

  // Nothing a filter drops may be the only word on a value.
  test('unsafe text on a side is said, whatever the setting is called and whatever else is wrong', () => {
    const unsafe = 'url(https://example.com/x)';
    const print = Object.keys(SAMPLE.brands['b'] ?? {}).find(name => name.startsWith('--print-')) ?? '--print-ink';
    expect(print.startsWith('--print-')).toBe(true);
    for (const name of [print, '--print-nope']) expect(codes(dark({ [name]: unsafe }))).toEqual(['IR540']);
    for (const name of ['--color-surface', '--palette-night']) expect(codes(dark({ [name]: unsafe }))).toEqual(['IR514']);
    expect(codes(dark({ '--palette-night': unsafe, '--heading-size': '2.5rem' })).sort()).toEqual(['IR514', 'IR540']);
    expect(codes(dark({ '--color-nope': unsafe })).sort()).toEqual(['IR539']);
  });

  test('a value longer than a value may be is refused on a side too', () => {
    const long = `rgb(0 0 0${' '.repeat(5000)})`;
    expect(codes(dark({ '--color-surface': long }))).toContain('IR514');
    expect(codes(dark({ '--palette-night': long }))).toContain('IR514');
  });

  test('IR541: a dark side says its colour scheme is dark', () => {
    expect(codes(dark({ '--color-scheme': 'light' }))).toEqual(['IR541']);
  });

  test('every brand rule runs on the side laid over its brand', () => {
    const found = dark({ '--color-surface': '#000000' }).filter(one => one.code === 'IR505');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every(one => one.where.startsWith('brands/b.dark.css: ') && one.message.startsWith('On the dark side of brand "b"'))).toBe(true);
    expect(codes(dark({ '--color-text': '#000000;}' }))).toContain('IR514');
  });
});

describe('a dark side says what its large fills are (0146)', () => {
  /** Deep, with a deep action wash and danger wash, since the atoms pages fill stacks with them. */
  const PAGE = { '--color-surface': '#101010', '--color-text': '#EEEEEE', '--wash-action': '#303030', '--wash-action-text': '#EEEEEE', '--wash-danger-solid': '#5A1A16', '--wash-danger-solid-text': '#EEEEEE' };
  const warned = (settings: Readonly<Record<string, string>>, brand = 'c') => dark(settings, brand).filter(one => one.code === 'IR547').map(one => one.where);

  test('IR547: an inverse panel left as the page\'s words turned round is a light slab, told once with its card', () => {
    const found = dark(PAGE, 'c').filter(one => one.code === 'IR547');
    expect(found.map(one => [one.severity, one.where])).toEqual([['warning', 'brands/c.dark.css: --inverse-panel']]);
    expect(found[0]?.message).toContain('it comes out light (#EEEEEE)');
    expect(found[0]?.fix).toContain('"--inverse-panel: var(--color-text);"');
  });

  test('a side that writes the panel itself is never warned, deep or light', () => {
    expect(warned({ ...PAGE, '--inverse-panel': '#202020', '--inverse-text': '#EEEEEE' })).toEqual([]);
    expect(warned({ ...PAGE, '--inverse-panel': 'var(--color-text)' })).toEqual([]);
  });

  test('a card colour the light brand wrote is told of on its own', () => {
    const found = checkWith(d => {
      ((d as Mutable<Definition>).sides as Record<string, Record<string, Record<string, string>>>)['dark']!['c'] = { '--color-scheme': 'dark', ...PAGE, '--inverse-panel': '#202020', '--inverse-text': '#EEEEEE' };
      (d.brands['c'] as Record<string, string>)['--inverse-raised'] = '#F4F4F4';
      (d as Mutable<Definition>).filled = { ...d.filled, c: (d.filled?.['c'] ?? []).filter(name => name !== '--inverse-raised') };
    });
    expect(found.filter(one => one.code === 'IR547').map(one => one.where)).toEqual(['brands/c.dark.css: --inverse-raised']);
  });

  test('a wash is told of only where a stack is filled with it', () => {
    const settings = { ...PAGE, '--inverse-panel': '#202020', '--inverse-text': '#EEEEEE', '--color-action': '#F0E0C0', '--button-surface': '#F0E0C0' };
    // No page fills a stack with the solid wash, which is this brand's button colour.
    expect(warned(settings)).toEqual([]);
    const { '--wash-action': _fill, '--wash-action-text': _words, ...unsaid } = settings;
    expect(warned(unsaid)).toEqual(['brands/c.dark.css: --wash-action']);
  });

  test('a page that is not dark has no light slab to tell of', () => {
    expect(warned({}, 'b')).toEqual([]);
  });
});

describe('a tap size for a finger (0130)', () => {
  const set = (value: string) => checkWith(d => Object.assign(d.brands['b'] as Record<string, string>, { '--tap-min-coarse': value }, { '--tap-min': '44px' }));

  test('it may be as large as --tap-min or larger', () => {
    expect(codes(set('48px'))).toEqual([]);
    expect(codes(set('var(--tap-min)'))).toEqual([]);
  });

  test('IR542: smaller, or not a size the check can read', () => {
    expect(codes(set('32px'))).toEqual(['IR542']);
    expect(codes(set('50%'))).toContain('IR542');
  });
});

/** The sample with brand `b` given a side of one kind, on top of what it has. */
const sided = (side: 'more-contrast' | 'dark.more-contrast', settings: Readonly<Record<string, string>>, brand = 'b', more: (brand: Record<string, string>) => void = () => undefined) =>
  checkWith(d => {
    const sides = ((d as Mutable<Definition>).sides ??= {}) as Record<string, Record<string, Record<string, string>>>;
    (sides[side] ??= {})[brand] = { ...settings };
    if (d.brands[brand] !== undefined) more(d.brands[brand] as Record<string, string>);
  });

describe('a brand may have a more contrast side (0130)', () => {
  test('its files are read beside the brand, and the dark one lies over the dark side', () => {
    expect(SAMPLE.sides?.['more-contrast']?.['a']?.['--rule-width']).toBe('2px');
    expect(SAMPLE.sides?.['dark.more-contrast']?.['a']?.['--palette-night']).toBe('#050607');
    const both = withSide(SAMPLE, 'a', 'dark.more-contrast').brands['a'] ?? {};
    expect(both['--color-scheme']).toBe('dark');
    expect(both['--palette-night']).toBe('#050607');
    // A brand with no file for both shows a reader who asks for both its dark side.
    const { 'dark.more-contrast': _both, ...sides } = SAMPLE.sides ?? {};
    expect(withSide({ ...SAMPLE, sides }, 'a', 'dark.more-contrast').brands['a']).toEqual(withSide(SAMPLE, 'a', 'dark').brands['a'] ?? {});
  });

  test('IR543: anything but a colour or a line width, a print ink, or a palette that is no colour', () => {
    for (const [name, value] of [['--heading-size', '40px'], ['--font-body', 'serif'], ['--shadow-low', 'none'], ['--print-ink', '#000000'], ['--color-scheme', 'dark'], ['--palette-gap', '4px']] as const) {
      expect(codes(sided('more-contrast', { [name]: value })).filter(code => code !== 'IR539')).toContain('IR543');
    }
  });

  test('IR544: a line may be drawn thicker, never thinner', () => {
    // On brand a, whose side already reaches the raised floors.
    const width = (value: string) =>
      checkWith(d => {
        ((d as Mutable<Definition>).sides as Record<string, Record<string, Record<string, string>>>)['more-contrast']!['a']!['--rule-width'] = value;
      });
    expect(codes(width('4px'))).toEqual([]);
    expect(codes(width('0px'))).toEqual(['IR544']);
    expect(codes(width('thin'))).toContain('IR544');
  });

  test('IR538 and IR539 are said of this side too', () => {
    expect(codes(sided('more-contrast', {}, 'z'))).toEqual(['IR538']);
    expect(codes(sided('more-contrast', { '--color-nope': '#000000' }))).toEqual(['IR539']);
  });

  test('text is measured at 7 and everything else at 4.5', () => {
    // Brand b as it is passes at 4.5 and 3; with a side, however small, the higher floors are asked of it.
    const found = sided('more-contrast', { '--color-muted': '#6A6A6A' }, 'b', brand => Object.assign(brand, { '--color-surface': '#FFFFFF' }));
    const text = found.filter(problem => problem.code === 'IR505' && problem.where.startsWith('brands/b.more-contrast.css: '));
    expect(text.some(problem => problem.message.includes('The least allowed is 7.'))).toBe(true);
    expect(text.every(problem => problem.message.startsWith('On the more contrast side of brand "b"'))).toBe(true);
  });

  test('IR545: a pair is never brought closer, however far apart it stays', () => {
    const found = checkWith(d => {
      const sides = (d as Mutable<Definition>).sides as Record<string, Record<string, Record<string, string>>>;
      sides['more-contrast']!['a']!['--color-text'] = '#2A3452';
    });
    // Said once for the setting that does it, with the worst pair and how many more.
    expect(codes(found)).toEqual(['IR545']);
    expect(found[0]?.where).toBe('brands/a.more-contrast.css: --color-text');
    expect(found[0]?.message).toMatch(/\d+ more pairs are brought closer by it too\./);
  });

  test('a change to the brand that the side does not follow names the side\'s file', () => {
    const found = checkWith(d => {
      (d.brands['a'] as Record<string, string>)['--color-action'] = '#B00000';
    });
    const under = found.filter(problem => problem.code === 'IR505');
    expect(under.length).toBeGreaterThan(0);
    expect(under.every(problem => problem.fix?.includes('brands/a.more-contrast.css') === true)).toBe(true);
  });

  test('IR546: a dark more contrast side needs a dark side', () => {
    expect(codes(sided('dark.more-contrast', { '--color-text': '#000000' }))).toEqual(['IR546']);
  });

  test('a fault the brand already has is said once, not again at the higher floor', () => {
    const found = sided('more-contrast', { '--rule-width': '4px' }, 'b', brand => Object.assign(brand, { '--color-muted': brand['--color-surface'] as string }));
    const places = found.filter(problem => problem.code === 'IR505').map(problem => problem.where.replace('.more-contrast', ''));
    expect(places.length).toBeGreaterThan(0);
    expect(new Set(places).size).toBe(places.length);
  });
});
