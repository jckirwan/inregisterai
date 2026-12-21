import { describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import type { WebImages } from '../../web/src/definition.ts';
import { generate } from '../src/index.ts';
import { imageSettings, usedImages } from '../src/images.ts';
import { brandStylesheet, webBundle } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const css = brandStylesheet(SAMPLE);
const images = webBundle(SAMPLE).images as WebImages;

/** The text of the block whose selector list contains `selector`. */
function blockOf(source: string, selector: string): string {
  const at = source.indexOf(selector);
  const open = source.indexOf('{', at);
  return source.slice(open, source.indexOf('}', open));
}

describe('the images in the web bundle', () => {
  test('each registered image is carried by name, with each picture, its address and its size', () => {
    expect(Object.keys(images.items).sort()).toEqual(['landscape', 'logo']);
    const logo = images.items['logo'];
    expect(logo?.alt).toBe('images.logo.alt');
    expect(Object.keys(logo?.variants ?? {}).sort()).toEqual(['b', 'c', 'default']);
    for (const variant of Object.values(logo?.variants ?? {})) expect(variant).toMatchObject({ width: 32, height: 32 });
    expect(logo?.variants['b']?.url).toMatch(/^\/assets\/files\/[0-9a-f]{64}\.svg$/);
    expect(images.items['landscape']?.variants['default']).toMatchObject({ width: 320, height: 180 });
  });

  test('a registry origin goes in front of every address, as it does for fonts', () => {
    const live = webBundle(SAMPLE, { fontBase: 'https://registry.example' }).images as WebImages;
    expect(live.items['logo']?.variants['default']?.url).toMatch(/^https:\/\/registry\.example\/assets\/files\/[0-9a-f]{64}\.svg$/);
    const bad = webBundle(SAMPLE, { fontBase: 'https://x.example/"><script>' }).images as WebImages;
    expect(bad.items['logo']?.variants['default']?.url.startsWith('/assets/files/')).toBe(true);
  });

  test('an image with no alt text and no decoration mark, or both, is left out, and so is one with no default picture', () => {
    const broken = (change: (image: Record<string, unknown>) => void): Definition => {
      const image = structuredClone(SAMPLE.images['logo']) as unknown as Record<string, unknown>;
      change(image);
      return { ...SAMPLE, images: { ...SAMPLE.images, logo: image as never } };
    };
    expect([...usedImages(broken(image => delete image['alt']), '').keys()]).toEqual(['landscape']);
    expect([...usedImages(broken(image => (image['decorative'] = true)), '').keys()]).toEqual(['landscape']);
    expect([...usedImages(broken(image => delete (image['variants'] as Record<string, unknown>)['default']), '').keys()]).toEqual(['landscape']);
  });

  test('a picture for a brand that does not exist, a file not stored, or a size that is not whole pixels is left out, and the rest stays', () => {
    const logo = structuredClone(SAMPLE.images['logo']) as unknown as { variants: Record<string, unknown> };
    logo.variants['zz'] = logo.variants['b'];
    logo.variants['c'] = { file: 'a'.repeat(64), width: 32, height: 32 };
    logo.variants['b'] = { ...(logo.variants['b'] as object), width: 3.5 };
    const used = usedImages({ ...SAMPLE, images: { ...SAMPLE.images, logo: logo as never } }, '');
    expect(Object.keys(used.get('logo')?.variants ?? {})).toEqual(['default']);
  });

  test('a name that is not safe to write into a stylesheet is never written', () => {
    const odd = { ...SAMPLE.images['logo'], name: 'x{}' } as never;
    expect(usedImages({ ...SAMPLE, images: { 'x{}': odd } }, '').size).toBe(0);
  });
});

describe('the brand stylesheet shows each brand its own picture', () => {
  test('every brand block says which picture of the logo it shows: its own, or the default', () => {
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-img-logo-default: block;');
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-img-logo-b: none;');
    expect(blockOf(css, '[data-brand="a"]')).toContain('--ir-img-logo-c: none;');
    expect(blockOf(css, '[data-brand="b"]')).toContain('--ir-img-logo-default: none;');
    expect(blockOf(css, '[data-brand="b"]')).toContain('--ir-img-logo-b: block;');
    expect(blockOf(css, '[data-brand="c"]')).toContain('--ir-img-logo-c: block;');
    expect(blockOf(css, '[data-brand="c"]')).toContain('--ir-img-logo-default: none;');
  });

  test('the page with no brand shows the default brand', () => {
    expect(blockOf(css, ':root, :host')).toContain('--ir-img-logo-default: block;');
  });

  test('each picture has one rule that shows it where the brand says, and an image with one picture needs none', () => {
    // In the blocks' layer, important, so a host's reset (an svg or img set to block) cannot show a hidden picture.
    expect(css).toContain('.ir-img-logo-b{display:var(--ir-img-logo-b,none)!important}');
    expect(css).toContain('.ir-img-logo-default{display:var(--ir-img-logo-default,none)!important}');
    expect(css).not.toContain('ir-img-landscape');
  });

  test('a brand with no picture of its own shows the default', () => {
    const settings = imageSettings({ ...SAMPLE, manifest: { ...SAMPLE.manifest, brands: [...SAMPLE.manifest.brands, 'd'] } }, 'd', '');
    expect(settings).toEqual({ '--ir-img-logo-default': 'block', '--ir-img-logo-b': 'none', '--ir-img-logo-c': 'none' });
  });
});

describe('the image files', () => {
  test('are written byte for byte under the hash and type that name them', () => {
    // Its own folder, never the shared generated/ that the web target's tests read (#250).
    const out = mkdtempSync(join(tmpdir(), 'ir-images-'));
    let files: ReturnType<typeof generate>;
    try {
      files = generate(SAMPLE, out);
      // generate only returns the files; writing them is writeGenerated's job, so the folder stays empty.
      expect(existsSync(join(out, 'web'))).toBe(false);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
    const written = files.filter(file => /^web\/assets\/files\/[0-9a-f]{64}\.svg$/.test(file.path));
    expect(written).toHaveLength(4);
    for (const file of written) {
      const hash = file.path.slice('web/assets/files/'.length, -'.svg'.length);
      expect(file.content).toBeInstanceOf(Uint8Array);
      expect(Buffer.from(file.content as Uint8Array).equals(readFileSync(join(ROOT, 'definition', 'assets', 'files', `${hash}.svg`)))).toBe(true);
    }
  });
});
