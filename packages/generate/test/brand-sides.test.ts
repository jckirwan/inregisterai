import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { imageSettings, usedImages } from '../src/images.ts';
import { brandStylesheet } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const { sides: _sides, ...rest } = SAMPLE;
const PLAIN = rest as Definition;

/** The sheet without its mark, which follows from everything before it. */
const sheet = (definition: Definition): string => brandStylesheet(definition).replace(/\n\/\* Its mark \(0051\)\. \*\/[\s\S]*$/, '\n');

/** The dark sections of a sheet. */
function darkSections(css: string): string {
  const start = css.indexOf("/* Brands' dark sides");
  const end = css.indexOf('/* The end of the dark sides. */');
  return start < 0 ? '' : css.slice(start, end);
}

describe('the dark side in the brand stylesheet (0130)', () => {
  const css = sheet(SAMPLE);
  const dark = darkSections(css);

  test('a definition with no side says nothing about one, and a side only adds its own section', () => {
    expect(sheet(PLAIN)).not.toContain('data-color-scheme');
    expect(sheet(PLAIN)).not.toContain('prefers-color-scheme');
    const without = css.replace(/\/\* Brands' dark sides[\s\S]*?\/\* The end of the dark sides\. \*\/\n\n/, '').replace(/\/\* Brands' more contrast sides[\s\S]*?\/\* The end of the more contrast sides\. \*\/\n\n/, '');
    expect(without).toBe(sheet(PLAIN));
  });

  test('it follows a reader who prefers dark, on a screen and never on paper', () => {
    expect(dark).toContain('@media screen and (prefers-color-scheme: dark) {');
    expect(dark).not.toMatch(/@media (?!screen)/);
    expect(dark).toContain('[data-brand="a"]:where(:not([data-color-scheme="light"], [data-color-scheme="light"] *))');
  });

  test('a part says its scheme to the browser, whether its host names a brand or not', () => {
    expect(dark).toContain(':where([data-brand]),\n:host(:not([data-brand])),\n:host([data-brand]) {\n  color-scheme: var(--color-scheme);\n}');
  });

  test('a page or a part held to a side wins over the reader, both ways', () => {
    for (const selector of [
      ':root:not([data-brand]):where(:not([data-color-scheme="light"]))',
      ':host([data-brand="a"]:not([data-color-scheme="light"]))',
      ':host([data-brand="a"][data-color-scheme="dark"])',
      ':host(:not([data-brand])[data-color-scheme="dark"])',
      '[data-brand="a"]:where([data-color-scheme="dark"], [data-color-scheme="dark"] *)',
      ':host([data-color-scheme="light"]) [data-brand="a"]',
    ])
      expect(dark).toContain(selector);
  });

  test('it holds only what differs, and the colour scheme the browser draws in', () => {
    expect(dark).toContain('--color-surface: var(--palette-night);');
    expect(dark).toContain('color-scheme: dark;');
    expect(dark).not.toContain('--radius-card');
    expect(dark).not.toContain('--font-body');
    expect(dark).not.toContain('data-brand="b"]:where');
  });

  test('the canvas behind a framed page is in the side too', () => {
    expect(dark).toContain(':root[data-ir-behind="a"]');
  });

  test('an image may have another picture on the dark side', () => {
    const [name, image] = [...usedImages(SAMPLE, '')][0] as [string, { variants: Record<string, unknown> }];
    const own = SAMPLE.images[name] as { variants: Record<string, unknown> };
    const images = { ...SAMPLE.images, [name]: { ...own, variants: { ...own.variants, 'a.dark': own.variants['default'] } } } as Definition['images'];
    const changed = { ...SAMPLE, images };
    expect(Object.keys(usedImages(changed, '').get(name)?.variants ?? {})).toContain('a.dark');
    expect(imageSettings(changed, 'a', '')[`--ir-img-${name}-a_dark`]).toBe('none');
    expect(imageSettings(changed, 'a', '', 'dark')[`--ir-img-${name}-a_dark`]).toBe('block');
    expect(darkSections(sheet(changed))).toContain(`--ir-img-${name}-a_dark: block;`);
    expect(image).toBeDefined();
  });
});

describe('a tap size for a finger in the brand stylesheet (0130)', () => {
  const coarse = (value: string): Definition => ({ ...PLAIN, brands: { ...PLAIN.brands, b: { ...PLAIN.brands['b'], '--tap-min-coarse': value } }, filled: { ...PLAIN.filled, b: (PLAIN.filled?.['b'] ?? []).filter(name => name !== '--tap-min-coarse') } });

  test('a brand that sets none says nothing of it', () => {
    expect(sheet(PLAIN)).not.toContain('pointer: coarse');
    expect(sheet(PLAIN)).not.toContain('--tap-min-coarse');
  });

  test('a brand that sets a larger one has it where the pointer is a finger, and nowhere else', () => {
    const css = sheet(coarse('56px'));
    expect(css).toContain('@media screen and (pointer: coarse) {\n[data-brand="b"],\n:host([data-brand="b"]) {\n  --tap-min: 56px;\n}\n}');
    expect(css).not.toContain('--tap-min-coarse');
  });
});

/** The more contrast section of a sheet. */
function contrastSection(css: string): string {
  const start = css.indexOf("/* Brands' more contrast sides");
  return start < 0 ? '' : css.slice(start, css.indexOf('/* The end of the more contrast sides. */'));
}

describe('the more contrast side in the brand stylesheet (0130)', () => {
  const css = sheet(SAMPLE);
  const more = contrastSection(css);
  const light = (brand: string, side: Readonly<Record<string, string>>): Definition => ({ ...PLAIN, sides: { 'more-contrast': { [brand]: side } } });

  test('a definition with no such side says nothing about contrast, and the dark sides are as without it', () => {
    const { 'more-contrast': _more, 'dark.more-contrast': _both, ...left } = SAMPLE.sides ?? {};
    const without = sheet({ ...SAMPLE, sides: left });
    expect(without).not.toContain('prefers-contrast');
    expect(css.replace(/\/\* Brands' more contrast sides[\s\S]*?\/\* The end of the more contrast sides\. \*\/\n\n/, '')).toBe(without);
  });

  test('it is for a screen whose reader asks for more contrast, and never for paper', () => {
    expect(more).toContain('@media screen and (prefers-contrast: more) and (prefers-color-scheme: light) {');
    expect(more).toContain('@media screen and (prefers-contrast: more) and (prefers-color-scheme: dark) {');
    for (const query of more.match(/@media [^{]+/g) ?? []) expect(query).toStartWith('@media screen and ');
  });

  test('with a dark side, the light values never lie over the dark page, held or preferred', () => {
    const lightReader = more.slice(0, more.indexOf('and (prefers-color-scheme: dark)'));
    expect(lightReader).toContain('[data-brand="a"]:where(:not([data-color-scheme="dark"], [data-color-scheme="dark"] *))');
    // A part held dark inside a light page is given the dark side's values back.
    expect(lightReader).toContain(':host([data-color-scheme="dark"]) [data-brand="a"]');
    expect(more).toContain(':host([data-brand="a"][data-color-scheme="dark"])');
    expect(more).toContain(':host([data-brand="a"][data-color-scheme="light"])');
  });

  test('a brand with no dark side gives it to every reader who asks, under both kinds of host', () => {
    const one = contrastSection(sheet(light('b', { '--rule-width': '6px' })));
    expect(one).toContain('@media screen and (prefers-contrast: more) {');
    expect(one).not.toContain('prefers-color-scheme');
    expect(one).toContain('[data-brand="b"],\n:host([data-brand="b"]) {');
    expect(one).toContain('--rule-width: 6px;');
    expect(one).not.toContain('--radius-card');
  });

  test('no selector is a bare :host, so a followed brand stays one sheet', () => {
    expect(more).not.toMatch(/(^|,\n):host\s*[{,]/);
  });

  test('the canvas behind a framed page is in the side too', () => {
    expect(more).toContain(':root[data-ir-behind="a"]');
  });
});
