import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fallbackFace, fontMetrics, loadDefinition } from '@inregister/definition';
import type { Definition, FontAsset, FontMetrics } from '@inregister/definition';
import type { WebFonts } from '../../web/src/definition.ts';
import { generate, writeGenerated } from '../src/index.ts';
import { brandStylesheet, usedFonts, webBundle } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const css = brandStylesheet(SAMPLE);
const fonts = webBundle(SAMPLE).fonts as WebFonts;

const LATIN_FIGTREE = '4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd';

/** The text of the block whose selector list contains `selector`. */
function blockOf(selector: string): string {
  const at = css.indexOf(selector);
  const open = css.indexOf('{', at);
  return css.slice(open, css.indexOf('}', open));
}

/** Every @font-face rule that names this family. */
function facesOf(family: string): string[] {
  return css.split('@font-face').filter(rule => rule.includes(`font-family: "${family}";`));
}

describe('the font rules', () => {
  test('a face is written with its file, weight, style, range and display', () => {
    const rule = facesOf('Figtree').find(text => text.includes(LATIN_FIGTREE) && text.includes('normal'));
    expect(rule).toBe(
      ` {\n  font-family: "Figtree";\n  src: url("/assets/files/${LATIN_FIGTREE}.woff2") format("woff2");\n  font-weight: 300 900;\n  font-style: normal;\n  unicode-range: ${SAMPLE.fonts['figtree']?.faces.find(face => face.file === LATIN_FIGTREE)?.unicodeRange};\n  font-display: swap;\n}\n\n`,
    );
  });

  test('every face of a used font is written, once', () => {
    for (const name of usedFonts(SAMPLE).keys()) {
      const font = SAMPLE.fonts[name] as FontAsset;
      expect(facesOf(font.family).filter(rule => rule.includes('src: url(')).length).toBe(font.faces.length);
    }
  });

  test('a font that has a stretch writes font-stretch', () => {
    const stretched: Definition = { ...SAMPLE, fonts: { ...SAMPLE.fonts, figtree: { ...(SAMPLE.fonts['figtree'] as FontAsset), faces: [{ ...(SAMPLE.fonts['figtree']?.faces[1] as FontAsset['faces'][number]), stretch: '75% 125%' }] } } };
    expect(brandStylesheet(stretched)).toContain('font-stretch: 75% 125%;');
  });

  test('each used family has fallback faces with all four overrides, in sane numbers', () => {
    for (const name of usedFonts(SAMPLE).keys()) {
      const family = (SAMPLE.fonts[name] as FontAsset).family;
      const rules = css.split('@font-face').filter(rule => rule.includes(`font-family: "${family} Fallback`));
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) checkFallback(rule);
    }
  });

  function checkFallback(rule: string): void {
    expect(rule).toMatch(/src: local\("(Arial|Times New Roman|Courier New)( Italic)?"\);/);
    for (const property of ['size-adjust', 'ascent-override', 'descent-override', 'line-gap-override']) {
      const found = new RegExp(`${property}: (\\d+\\.\\d{2})%;`).exec(rule);
      expect(found).not.toBeNull();
      const value = Number(found?.[1]);
      // A real font sits within these (a condensed font such as Big Shoulders is narrow, so its local stand-in is scaled down and its ascent scaled up): letters about as wide as the local font's, a line that rises well above and a little below.
      const [low, high] = property === 'size-adjust' ? [40, 160] : property === 'ascent-override' ? [40, 250] : property === 'descent-override' ? [5, 60] : [0, 40];
      expect(value).toBeGreaterThanOrEqual(low);
      expect(value).toBeLessThan(high);
    }
  }

  test('a brand puts the fallback right after its family', () => {
    expect(blockOf('[data-brand="a"]')).toContain('--ir-font-body: "Figtree", "Figtree Fallback", system-ui, sans-serif;');
    expect(blockOf('[data-brand="a"]')).toContain('--ir-font-heading: "Archivo", "Archivo Fallback 900 75", system-ui, sans-serif;');
    expect(blockOf('[data-brand="b"]')).toContain('--ir-font-heading: "Big Shoulders Display", "Big Shoulders Display Fallback 800 caps", system-ui, sans-serif;');
    expect(blockOf('[data-brand="c"]')).toContain('--ir-font-body: "Source Serif 4", "Source Serif 4 Fallback", Georgia, serif;');
    expect(blockOf(':root, :host')).toContain('--ir-font-code: "JetBrains Mono", "JetBrains Mono Fallback", ui-monospace, monospace;');
  });

  test('a heading drawn bolder or narrower gets a fallback measured at that weight and width, so the swap does not rewrap it', () => {
    // Brand A draws headings at weight 900 and --heading-stretch 75%. The fallback is measured from the font at exactly that instance.
    const rules = facesOf('Archivo Fallback 900 75');
    expect(rules.length).toBe(1);
    const expected = fallbackFace(fontMetrics(SAMPLE, 'archivo', { wght: 900, wdth: 75 }) as FontMetrics, 'sans')!;
    expect(rules[0]).toContain(`size-adjust: ${(expected.sizeAdjust * 100).toFixed(2)}%;`);
    expect(rules[0]).toContain(`ascent-override: ${(expected.ascentOverride * 100).toFixed(2)}%;`);
    // Nothing draws Archivo as body text, so it has no plain body fallback: only the faces a stack names are written.
    expect(facesOf('Archivo Fallback')).toEqual([]);
  });

  test('a width the font cannot draw is held to the widths it has, and a font with no width of its own is not narrowed', () => {
    const def: Definition = {
      ...SAMPLE,
      brands: { ...SAMPLE.brands, a: { ...SAMPLE.brands['a'], '--heading-stretch': '50%' }, c: { ...SAMPLE.brands['c'], '--heading-stretch': 'condensed' } },
    };
    const sheet = brandStylesheet(def);
    // Archivo's widths run from 62% to 125%, so 50% is drawn at 62%.
    expect(sheet).toContain('--ir-font-heading: "Archivo", "Archivo Fallback 900 62", system-ui, sans-serif;');
    // Source Serif 4 has one width, so the browser draws it as it comes, and its fallback keeps the full width. Its heading is italic.
    expect(sheet).toContain('--ir-font-heading: "Source Serif 4", "Source Serif 4 Fallback 400 italic", Georgia, serif;');
  });

  test('a stack that starts with a family nobody registered is left alone', () => {
    const system: Definition = { ...SAMPLE, brands: { ...SAMPLE.brands, b: { ...SAMPLE.brands['b'], '--font-body': '"Helvetica Neue", Arial, sans-serif' } } };
    expect(brandStylesheet(system)).toContain('--ir-font-body: "Helvetica Neue", Arial, sans-serif;');
    expect(brandStylesheet(system)).not.toContain('Helvetica Neue Fallback');
  });

  test('a font no brand uses writes no @font-face', () => {
    const extra: Definition = { ...SAMPLE, fonts: { ...SAMPLE.fonts, unused: { ...(SAMPLE.fonts['figtree'] as FontAsset), name: 'unused', family: 'Unused Sans' } } };
    expect(brandStylesheet(extra)).not.toContain('Unused Sans');
    expect(generate(extra).filter(file => file.path.endsWith('.woff2')).length).toBe(generate(SAMPLE).filter(file => file.path.endsWith('.woff2')).length);
  });

  test('letters are smoothed once, on the brand that asks, and nothing is written otherwise', () => {
    expect(css).not.toContain('font-smoothing');
    const smoothed = (value: string): string => brandStylesheet({ ...SAMPLE, brands: { ...SAMPLE.brands, b: { ...SAMPLE.brands['b'], '--letter-smoothing': value } } });
    const sheet = smoothed('antialiased');
    expect(sheet.match(/-webkit-font-smoothing: antialiased;/g)).toHaveLength(1);
    expect(sheet.match(/-moz-osx-font-smoothing: grayscale;/g)).toHaveLength(1);
    expect(sheet.indexOf('-webkit-font-smoothing')).toBeGreaterThan(sheet.indexOf('/* Brand b'));
    expect(smoothed('auto')).not.toContain('font-smoothing');
  });

  test('font-synthesis is left to the site unless a brand asks', () => {
    expect(css).not.toMatch(/(^|[^-])font-synthesis:/m);
    const asks: Definition = { ...SAMPLE, brands: { ...SAMPLE.brands, b: { ...SAMPLE.brands['b'], '--font-synthesis': 'none' } } };
    const sheet = brandStylesheet(asks);
    const b = sheet.slice(sheet.indexOf('/* Brand b'), sheet.indexOf('/* Brand c'));
    expect(b).toContain('  font-synthesis: none;');
    expect(sheet.slice(0, sheet.indexOf('/* Brand b'))).not.toMatch(/(^|[^-])font-synthesis:/m);
  });

  test('a font the site loads itself reads the site loader variable, even one called --font-body, and writes no face (#83)', () => {
    const site: Definition = {
      ...SAMPLE,
      fonts: { ...SAMPLE.fonts, inter: { name: 'inter', kind: 'font', family: 'Inter', fallback: 'sans', licence: 'SIL Open Font Licence 1.1', loaded: 'site', variable: '--font-body', faces: [] } },
      brands: { ...SAMPLE.brands, b: { ...SAMPLE.brands['b'], '--font-body': '"Inter", system-ui, sans-serif' } },
    };
    const sheet = brandStylesheet(site);
    const b = sheet.slice(sheet.indexOf('/* Brand b'), sheet.indexOf('/* Brand c'));
    expect(b).toContain('  --ir-font-body: var(--font-body, "Inter"), system-ui, sans-serif;');
    expect(sheet).not.toContain('font-family: "Inter"');
    expect(sheet).not.toContain('Inter Fallback');
    const plain: Definition = { ...site, fonts: { ...site.fonts, inter: { ...(site.fonts['inter'] as FontAsset), variable: undefined as unknown as string } } };
    expect(brandStylesheet(plain)).toContain('  --ir-font-body: "Inter", system-ui, sans-serif;');
  });

  test('font settings are written with the ir prefix, so a site loader that names --font-body is never touched', () => {
    expect(css).not.toMatch(/^\s+--font-[a-z-]+:/m);
    expect(css).not.toContain('var(--font-');
    // The step rules sit in the blocks' layer, where each declaration is important (see layer.ts).
    expect(css).toContain('.ir-face-body{font-family:var(--ir-font-body)!important}');
    expect(blockOf('[data-brand="a"]')).toContain('--ir-font-display:');
  });

  test('the fallback face sits before the brand that uses it, so a face is declared before it is named', () => {
    expect(css.indexOf('@font-face')).toBeLessThan(css.indexOf(':root, :host'));
  });
});

describe('what a first screen preloads', () => {
  test('each brand has at most two files, each a Latin upright face', () => {
    expect(fonts.base).toBe('');
    for (const id of SAMPLE.manifest.brands) {
      const urls = fonts.preload[id] ?? [];
      expect(urls.length).toBeGreaterThan(0);
      expect(urls.length).toBeLessThanOrEqual(2);
      expect(new Set(urls).size).toBe(urls.length);
      for (const url of urls) {
        const hash = /\/assets\/files\/([0-9a-f]{64})\.woff2$/.exec(url)?.[1];
        const face = Object.values(SAMPLE.fonts).flatMap(font => font.faces).find(item => item.file === hash);
        expect(face?.style).toBe('normal');
        expect(face?.subset).toBe('latin');
      }
    }
  });

  test('brand A preloads its body face, then its heading face', () => {
    expect(fonts.preload['a']).toEqual([`/assets/files/${LATIN_FIGTREE}.woff2`, `/assets/files/${SAMPLE.fonts['archivo']?.faces.find(face => face.style === 'normal' && face.subset === 'latin')?.file}.woff2`]);
  });

  test('brand C, which sets heading and body in one font, preloads one file', () => {
    expect(fonts.preload['c']?.length).toBe(1);
  });
});

describe('the font files', () => {
  test('generate writes each used file, byte for byte, under its hash', () => {
    const out = mkdtempSync(join(tmpdir(), 'ir-fonts-'));
    try {
      writeGenerated(SAMPLE, out);
      for (const font of usedFonts(SAMPLE).values()) {
        for (const face of font.faces) {
          const written = readFileSync(join(out, 'web', 'assets', 'files', `${face.file}.woff2`));
          const stored = readFileSync((SAMPLE.assetFiles[face.file] as { path: string }).path);
          expect(written.equals(stored)).toBe(true);
        }
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test('with a served folder, each file is also written there, under assets/files (#150)', () => {
    const out = mkdtempSync(join(tmpdir(), 'ir-fonts-'));
    const served = mkdtempSync(join(tmpdir(), 'ir-public-'));
    try {
      writeGenerated(SAMPLE, out, { files: served });
      for (const font of usedFonts(SAMPLE).values()) {
        for (const face of font.faces) {
          const written = readFileSync(join(served, 'assets', 'files', `${face.file}.woff2`));
          expect(written.equals(readFileSync(join(out, 'web', 'assets', 'files', `${face.file}.woff2`)))).toBe(true);
        }
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
      rmSync(served, { recursive: true, force: true });
    }
  });

  test('the bundle the live registry serves carries the same fonts', () => {
    expect(webBundle(SAMPLE).fonts as WebFonts).toEqual(fonts);
  });
});
