import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { IMAGE_TYPES, borderImage, darkPictureKey, resolveToken, sideOf } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import type { OutputFile } from './index.ts';

/** One drawn file of an image, as the web bundle carries it. */
export interface WebImageVariant {
  /** Where the file is served from: the registry's origin (or none) and `/assets/files/<sha256>.<type>`. */
  readonly url: string;
  readonly width: number;
  readonly height: number;
}

/** One image as the web bundle carries it. */
export interface WebImage {
  /** The key of the shared word that says what it shows. Absent for a decorative image. */
  readonly alt?: string;
  readonly decorative?: true;
  /** `default`, and a key for each brand that has a picture of its own. */
  readonly variants: Readonly<Record<string, WebImageVariant>>;
}

/** The images a site can draw. */
export interface WebImages {
  readonly items: Readonly<Record<string, WebImage>>;
}

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isSize = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 20000;

/**
 * The registered images that are safe to draw, by name, sorted. An image keeps only the variants that name a brand (or
 * `default`), whose file is stored as a picture, and whose size is whole pixels; an image with no such `default`, or with
 * no alt text and no decoration mark, or both, is left out. The check refuses all of it at the door, and this holds if
 * one slips by, so a stylesheet or a page never gets a name or an address it should not.
 */
export function usedImages(definition: Definition, fontBase: string): Map<string, WebImage & { readonly files: readonly string[] }> {
  const out = new Map<string, WebImage & { files: string[] }>();
  for (const name of Object.keys(definition.images).sort()) {
    const image = definition.images[name];
    if (image === undefined || !NAME.test(name) || image.kind !== 'image') continue;
    const decorative = image.decorative === true;
    if (decorative === (typeof image.alt === 'string')) continue;
    const variants: Record<string, WebImageVariant> = {};
    const files: string[] = [];
    for (const [key, variant] of Object.entries(image.variants ?? {})) {
      if (key !== 'default' && !definition.manifest.brands.includes(key) && !darkKeys(definition).has(key)) continue;
      if (typeof variant?.file !== 'string' || !isSize(variant.width) || !isSize(variant.height)) continue;
      const stored = Object.hasOwn(definition.assetFiles, variant.file) ? definition.assetFiles[variant.file] : undefined;
      const type = stored === undefined ? '' : extname(stored.path).slice(1);
      if (stored === undefined || !IMAGE_TYPES.some(known => known === type)) continue;
      variants[key] = { url: `${fontBase}/assets/files/${variant.file}.${type}`, width: variant.width, height: variant.height };
      files.push(`${variant.file}.${type}`);
    }
    if (variants['default'] === undefined) continue;
    out.set(name, { ...(decorative ? { decorative: true as const } : { alt: image.alt as string }), variants, files });
  }
  return out;
}

/** The variants a dark side may show: one for each brand that has a dark side (0130). */
export const darkKeys = (definition: Definition): Set<string> => new Set(definition.manifest.brands.filter(brand => sideOf(definition, brand, 'dark') !== undefined).map(darkPictureKey));

/** The variant a brand shows: its own, else the default one. Its dark side shows its dark picture where there is one. */
function variantFor(variants: Readonly<Record<string, unknown>>, brand: string, side?: 'dark'): string {
  const keys = [...(side === 'dark' ? [darkPictureKey(brand)] : []), brand];
  return keys.find(key => Object.hasOwn(variants, key)) ?? 'default';
}

/** What the web bundle says about images. */
export function webImages(definition: Definition, fontBase: string): WebImages {
  const items: Record<string, WebImage> = {};
  for (const [name, { files: _files, ...image }] of usedImages(definition, fontBase)) items[name] = image;
  return { items };
}

/** The class an image's picture for one variant carries, so the brand stylesheet can show the one the brand has. */
export const imageClass = (name: string, key: string): string => `ir-img-${name}-${key.replace('.', '_')}`;

/**
 * The settings that say, for one brand, which picture of each image to show: `block` for the picture the brand has (its
 * own, or `default` when it has none of its own) and `none` for the rest. An image with one picture needs none.
 */
export function imageSettings(definition: Definition, brand: string, fontBase: string, side?: 'dark'): Tokens {
  const out: Record<string, string> = {};
  for (const [name, image] of usedImages(definition, fontBase)) {
    const keys = Object.keys(image.variants);
    if (keys.length < 2) continue;
    const chosen = variantFor(image.variants, brand, side);
    for (const key of keys) out[`--${imageClass(name, key)}`] = key === chosen ? 'block' : 'none';
  }
  return out;
}

/** The rules that show a picture where the brand in force shows it. Empty when no image has more than one picture. */
export function imageRules(definition: Definition, fontBase: string): string {
  const rules: string[] = [];
  for (const [name, image] of usedImages(definition, fontBase)) {
    const keys = Object.keys(image.variants);
    if (keys.length < 2) continue;
    for (const key of keys) rules.push(`.${imageClass(name, key)}{display:var(--${imageClass(name, key)},none)}\n`);
  }
  return rules.length === 0 ? '' : `/* Images: each picture of an image shows where the brand in force has it. */\n${rules.join('')}`;
}

/**
 * A card's border picture as the stylesheet writes it: the brand names a registered image, and only here does the name
 * become an address (0129). A name no image has draws the plain border.
 */
export function borderPicture(definition: Definition, brand: string, tokens: Tokens, fontBase: string, side?: 'dark'): Tokens {
  const value = resolveToken('--card-border-image', tokens, definition.sharedTokens);
  if (value === undefined || value.trim() === 'none') return {};
  const read = borderImage(value);
  const image = read === undefined ? undefined : usedImages(definition, fontBase).get(read.image);
  const url = image === undefined ? undefined : image.variants[variantFor(image.variants, brand, side)]?.url;
  return { '--card-border-image': read === undefined || url === undefined ? 'none' : `url("${url}") ${read.rest}`.trim() };
}

/** The image files a site carries, byte for byte, under the hash and type that name them. */
export function imageFiles(definition: Definition): OutputFile[] {
  const files: OutputFile[] = [];
  const written = new Set<string>();
  for (const image of usedImages(definition, '').values()) {
    for (const file of image.files) {
      const hash = file.slice(0, 64);
      const stored = Object.hasOwn(definition.assetFiles, hash) ? definition.assetFiles[hash] : undefined;
      if (stored === undefined || written.has(file)) continue;
      written.add(file);
      files.push({ path: `web/assets/files/${file}`, content: new Uint8Array(readFileSync(stored.path)) });
    }
  }
  return files;
}
