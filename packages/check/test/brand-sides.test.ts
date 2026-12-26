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
    expect(codes(dark({ '--palette-night': unsafe, '--heading-size': '40px' })).sort()).toEqual(['IR514', 'IR540']);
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
