import { describe, expect, test } from 'bun:test';
import { fontMetrics, loadDefinition } from '@inregister/definition';
import type { Definition, FontAsset, FontMetrics } from '@inregister/definition';
import type { WebFonts } from '../../web/src/definition.ts';
import { brandStylesheet, brandStylesheetWith, fontFaces, fontPreload, usedFonts, webBundle } from '../src/web.ts';
import { join } from 'node:path';
import { generate } from '../src/index.ts';
import { fontBaseFromEnv } from '../src/run.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

const HOSTILE_RANGE = 'U+0-FF; } body { display: none } @font-face { font-family: x';

/** The sample with one font changed. */
function withFont(name: string, change: (font: FontAsset) => FontAsset): Definition {
  return { ...SAMPLE, fonts: { ...SAMPLE.fonts, [name]: change(SAMPLE.fonts[name] as FontAsset) } };
}

/** The text of the block whose selector list contains `selector`. */
function blockOf(css: string, selector: string): string {
  const at = css.indexOf(selector);
  const open = css.indexOf('{', at);
  return css.slice(open, css.indexOf('}', open));
}

/** Every @font-face rule that names this family. */
function facesOf(css: string, family: string): string[] {
  return css.split('@font-face').filter(rule => rule.includes(`font-family: "${family}";`));
}

/** The sample with its brand settings changed. */
function withBrands(change: (brands: Record<string, Record<string, string>>) => void, shared: Record<string, string> = {}): Definition {
  const brands = structuredClone(SAMPLE.brands) as Record<string, Record<string, string>>;
  change(brands);
  return { ...SAMPLE, brands, sharedTokens: { ...SAMPLE.sharedTokens, ...shared } };
}

describe('a font the door should have refused is never written (finding 1)', () => {
  test('a character range that breaks out of its rule skips that face', () => {
    const def = withFont('figtree', font => ({ ...font, faces: font.faces.map((face, index) => (index === 1 ? { ...face, unicodeRange: HOSTILE_RANGE } : face)) }));
    const css = brandStylesheet(def);
    expect(css).not.toContain('display: none');
    expect(css).not.toContain('} body');
    expect(facesOf(css, 'Figtree').filter(rule => rule.includes('src: url(')).length).toBe(3);
    expect(css).not.toContain('4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd');
  });

  test('a width that breaks out of its rule skips that face', () => {
    const def = withFont('figtree', font => ({ ...font, faces: font.faces.map((face, index) => (index === 0 ? { ...face, stretch: '1%; } body { display: none' } : face)) }));
    expect(brandStylesheet(def)).not.toContain('display: none');
  });

  test('a subset that is not a plain name skips that face', () => {
    const def = withFont('figtree', font => ({ ...font, faces: font.faces.map((face, index) => (index === 0 ? { ...face, subset: 'x"; }' } : face)) }));
    expect(facesOf(brandStylesheet(def), 'Figtree').filter(rule => rule.includes('src: url(')).length).toBe(3);
  });

  test('a family that breaks out of its rule writes nothing and leaves the stacks as written', () => {
    const def = withFont('figtree', font => ({ ...font, family: 'Figtree"; } body { display: none } @font-face { font-family: "x' }));
    const sheet = brandStylesheet(def);
    expect(sheet).not.toContain('display: none');
    expect(sheet).not.toContain('} body');
    expect(usedFonts(def).has('figtree')).toBe(false);
  });
});

describe('a stylesheet that is whole (finding 2)', () => {
  /** Measures Archivo at 75% wide as a font with no width, which would write Infinity%. */
  const hostile: typeof fontMetrics = (definition, name, instance, style) => {
    const real = fontMetrics(definition, name, instance, style) as FontMetrics;
    return instance?.wdth === 75 ? { ...real, avgWidth: 0 } : real;
  };

  test('a fallback face that is not made of sane numbers is skipped, and nothing in the sheet is Infinity or NaN', () => {
    const css = brandStylesheetWith(SAMPLE, '', hostile);
    expect(css).not.toMatch(/Infinity|NaN|-\d+\.\d+%/);
    expect(facesOf(css, 'Archivo Fallback 900 75')).toEqual([]);
  });

  test('a stack names only the fallback face that was written', () => {
    const css = brandStylesheetWith(SAMPLE, '', hostile);
    // The heading is drawn at 900 and 75%. That face was skipped, so the stack does not name it, or any other Archivo fallback.
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-font-heading: "Archivo", system-ui, sans-serif;');
    // Brand B's own fallback is still written and named.
    expect(blockOf(css, '[data-brand="b"]')).toContain('"Big Shoulders Display Fallback 800 caps"');
  });
});

describe('a face whose file is not stored is not written (finding 3)', () => {
  test('one dropped file loses its face and nothing else', () => {
    const dropped = '7242fa62d13d46172816b266f03c027999faa3755a52c2124bc2c440f6f4b983';
    const assetFiles = Object.fromEntries(Object.entries(SAMPLE.assetFiles).filter(([hash]) => hash !== dropped));
    const css = brandStylesheet({ ...SAMPLE, assetFiles });
    expect(css).not.toContain(dropped);
    expect(facesOf(css, 'Figtree').filter(rule => rule.includes('src: url(')).length).toBe(3);
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-font-body: "Figtree", "Figtree Fallback", system-ui, sans-serif;');
  });

  test('a family with no stored face gets no face, no fallback and no preload, and its stacks stay as written', () => {
    const hashes = new Set((SAMPLE.fonts['figtree'] as FontAsset).faces.map(face => face.file));
    const assetFiles = Object.fromEntries(Object.entries(SAMPLE.assetFiles).filter(([hash]) => !hashes.has(hash)));
    const def = { ...SAMPLE, assetFiles };
    const css = brandStylesheet(def);
    expect(css).not.toContain('Figtree Fallback');
    expect(css).not.toContain('font-family: "Figtree"');
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-font-body: "Figtree", system-ui, sans-serif;');
    for (const url of fontPreload(def)['a'] ?? []) expect([...hashes].some(hash => url.includes(hash))).toBe(false);
    expect(fontPreload(def)['a']?.length).toBe(1);
  });
});

describe('every brand block carries its own font stacks (finding 4)', () => {
  const def = withBrands(
    brands => {
      delete (brands['b'] as Record<string, string>)['--font-heading'];
      delete (brands['b'] as Record<string, string>)['--font-body'];
      (brands['b'] as Record<string, string>)['--heading-weight'] = '400';
      (brands['b'] as Record<string, string>)['--heading-case'] = 'none';
    },
    { '--font-heading': '"Archivo", sans-serif' },
  );
  const css = brandStylesheet(def);

  test('a brand that sets no font gets the fallback for its own heading, not the default brand\'s', () => {
    const b = blockOf(css, '[data-brand="b"]');
    expect(b).toContain('--ir-font-heading: "Archivo", "Archivo Fallback", sans-serif;');
    expect(b).not.toContain('Archivo Fallback 900 75');
  });

  test('the brand that sets a heavy, narrow heading still names its own fallback', () => {
    expect(blockOf(css, '[data-brand="a"]')).toContain('"Archivo Fallback 900 75"');
  });

  test('a brand block writes all three stacks it has, from its own setting or the shared one', () => {
    const c = blockOf(css, '[data-brand="c"]');
    expect(c).toContain('--ir-font-code: "JetBrains Mono", "JetBrains Mono Fallback", ui-monospace, monospace;');
    expect(c).toContain('--ir-font-heading:');
    expect(c).toContain('--ir-font-body:');
  });
});

describe('italic headings (finding 5)', () => {
  const css = brandStylesheet(SAMPLE);

  test('a heading set in italic is measured at the italic face and named for it', () => {
    expect(SAMPLE.brands['c']?.['--heading-style']).toBe('italic');
    expect(blockOf(css, '[data-brand="c"]')).toContain('--ir-font-heading: "Source Serif 4", "Source Serif 4 Fallback 400 italic", Georgia, serif;');
    expect(blockOf(css, '[data-brand="c"]')).toContain('--ir-font-body: "Source Serif 4", "Source Serif 4 Fallback", Georgia, serif;');
  });

  test('the italic fallback face stands in for the italic local font', () => {
    const rules = facesOf(css, 'Source Serif 4 Fallback 400 italic');
    expect(rules.length).toBe(1);
    expect(rules[0]).toContain('src: local("Times New Roman Italic");');
    expect(rules[0]).toContain('font-style: italic;');
  });

  test('oblique counts as italic', () => {
    const def = withBrands(brands => ((brands['c'] as Record<string, string>)['--heading-style'] = 'oblique'));
    expect(brandStylesheet(def)).toContain('"Source Serif 4 Fallback 400 italic"');
  });

  test('a font with no italic face is drawn upright, so its fallback is upright', () => {
    const def = withFont('source-serif-4', font => ({ ...font, faces: font.faces.filter(face => face.style === 'normal') }));
    const sheet = brandStylesheet(def);
    expect(sheet).not.toContain('italic"');
    expect(blockOf(sheet, '[data-brand="c"]')).toContain('--ir-font-heading: "Source Serif 4", "Source Serif 4 Fallback", Georgia, serif;');
  });
});

describe('the font base (finding 7)', () => {
  const BASE = 'https://registry.example';

  test('it is empty unless given', () => {
    expect(brandStylesheet(SAMPLE)).toContain('url("/assets/files/');
    expect((webBundle(SAMPLE).fonts as WebFonts).base).toBe('');
  });

  test('every font source and every preload URL is absolute when a base is given', () => {
    const css = brandStylesheet(SAMPLE, { fontBase: BASE });
    const sources = [...css.matchAll(/src: url\("([^"]+)"\)/g)].map(match => match[1] as string);
    expect(sources.length).toBeGreaterThan(0);
    for (const url of sources) expect(url).toMatch(/^https:\/\/registry\.example\/assets\/files\/[0-9a-f]{64}\.woff2$/);
    const fonts = webBundle(SAMPLE, { fontBase: BASE }).fonts as WebFonts;
    expect(fonts.base).toBe(BASE);
    for (const urls of Object.values(fonts.preload)) for (const url of urls) expect(url).toMatch(/^https:\/\/registry\.example\/assets\/files\/[0-9a-f]{64}\.woff2$/);
    expect(fontFaces(SAMPLE, { fontBase: BASE })).toContain(`${BASE}/assets/files/`);
    expect(fontPreload(SAMPLE, { fontBase: BASE })['a']?.[0]).toStartWith(`${BASE}/assets/files/`);
  });

  test('an origin with a port or http is taken', () => {
    expect((webBundle(SAMPLE, { fontBase: 'http://localhost:3000' }).fonts as WebFonts).base).toBe('http://localhost:3000');
  });

  test('anything else falls back to the site\'s own address', () => {
    const bad = ['https://registry.example/', 'https://registry.example/path', 'https://registry.example?x=1', 'https://registry.example"); } body { display: none } x({"', 'https://reg istry.example', "https://registry.example'", 'ftp://registry.example', '//registry.example', '/assets', 'javascript:alert(1)', 'https://'];
    for (const fontBase of bad) {
      expect((webBundle(SAMPLE, { fontBase }).fonts as WebFonts).base).toBe('');
      expect(brandStylesheet(SAMPLE, { fontBase })).toContain('url("/assets/files/');
      expect(brandStylesheet(SAMPLE, { fontBase })).not.toContain('registry.example');
    }
  });
});

describe('only the fallbacks a stack names are written (finding 8)', () => {
  test('a font used only for headings has no body fallback', () => {
    const css = brandStylesheet(SAMPLE);
    expect(facesOf(css, 'Archivo Fallback')).toEqual([]);
    expect(facesOf(css, 'Big Shoulders Display Fallback')).toEqual([]);
  });

  test('every fallback face written is named by some stack, and every named fallback is written', () => {
    const css = brandStylesheet(SAMPLE);
    const written = [...css.matchAll(/font-family: "([^"]+ Fallback[^"]*)";/g)].map(match => match[1] as string);
    expect(written.length).toBeGreaterThan(0);
    for (const name of written) expect(css).toContain(`"${name}",`);
    const named = new Set([...css.matchAll(/--font-(?:heading|body|code): [^;]*"([^"]+ Fallback[^"]*)"/g)].map(match => match[1] as string));
    for (const name of named) expect(written).toContain(name);
  });
});

describe('a site built to follow a registry', () => {
  test('writes the same font addresses the registry will send, so nothing is fetched twice and the first message matches', () => {
    const files = generate(SAMPLE, undefined, { fontBase: 'https://registry.example' });
    const css = String(files.find(file => file.path === 'web/brands.css')?.content);
    expect(css).toContain('src: url("https://registry.example/assets/files/');
    const bundle = JSON.parse(String(files.find(file => file.path === 'web/definition.json')?.content)) as { fonts: { base: string } };
    expect(bundle.fonts.base).toBe('https://registry.example');
  });

  test('the font base is the origin of INREGISTER_URL, the registry address the site is built with', () => {
    expect(fontBaseFromEnv({ INREGISTER_URL: 'https://inregisterai.onrender.com/' })).toBe('https://inregisterai.onrender.com');
    expect(fontBaseFromEnv({ INREGISTER_URL: 'https://registry.example/some/path' })).toBe('https://registry.example');
    expect(fontBaseFromEnv({})).toBe('');
    expect(fontBaseFromEnv({ INREGISTER_URL: 'not a url' })).toBe('');
  });
});
