import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { IMAGE_TYPES, imageUses, sniffImage, unsafeSvg, ownValue, darkPictureKey, sideOf } from '@inregister/definition';
import type { Definition, ImageAsset } from '@inregister/definition';
import { SET_NAME } from './assets.ts';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestIn } from './lookup.ts';

/**
 * Images.
 *
 * IR817 an image is not the shape an image has
 * IR818 an image has a variant whose file is not stored
 * IR819 an image has a variant whose file is not the kind of image its name says it is
 * IR820 an SVG image carries script, an event attribute, or a reference to something outside the drawing
 * IR821 an image has no alt text and is not decorative, or is both
 * IR822 an image's alt text is missing in a language
 * IR823 an image has a variant for a brand that does not exist
 * IR824 a page or composite asks for an image that is not registered
 */

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const SHA256 = /^[0-9a-f]{64}$/;

function shapeProblems(image: unknown): string[] {
  if (!isRecord(image)) return ['is not an object'];
  const found: string[] = [];
  if (image['kind'] !== 'image') found.push('has a "kind" that is not "image"');
  if (typeof image['name'] !== 'string' || !SET_NAME.test(image['name'])) found.push('has a "name" that is not lowercase letters, digits and hyphens');
  if (typeof image['licence'] !== 'string' || image['licence'].trim() === '') found.push('has no "licence"');
  if (image['alt'] !== undefined && (typeof image['alt'] !== 'string' || image['alt'].trim() === '')) found.push('has an "alt" that is not the key of a shared word');
  if (image['decorative'] !== undefined && typeof image['decorative'] !== 'boolean') found.push('has a "decorative" that is not true or false');
  const variants = image['variants'];
  if (!isRecord(variants) || !isRecord(variants['default'])) found.push('has no "default" variant');
  if (isRecord(variants)) {
    for (const [key, variant] of Object.entries(variants)) {
      if (!isRecord(variant)) {
        found.push(`has a variant "${key}" that is not an object`);
        continue;
      }
      if (typeof variant['file'] !== 'string' || !SHA256.test(variant['file'])) found.push(`has a variant "${key}" whose "file" is not a sha256 hash`);
      for (const side of ['width', 'height'] as const) {
        const size = variant[side];
        if (typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > 20000) found.push(`has a variant "${key}" whose "${side}" is not a whole number of pixels from 1 to 20000`);
      }
    }
  }
  return found;
}

const readBefore = new Map<string, { type: string | undefined; unsafe: string | undefined }>();

/** What a stored file is, from its bytes alone. Remembered by hash and path. */
function readImage(hash: string, path: string): { type: string | undefined; unsafe: string | undefined } {
  const key = `${hash}\0${path}`;
  const known = readBefore.get(key);
  if (known !== undefined) return known;
  let result: { type: string | undefined; unsafe: string | undefined };
  try {
    const bytes = new Uint8Array(readFileSync(path));
    const type = sniffImage(bytes);
    result = { type, unsafe: type === 'svg' ? unsafeSvg(bytes) : undefined };
  } catch {
    result = { type: undefined, unsafe: undefined };
  }
  readBefore.set(key, result);
  return result;
}

export function checkImages(definition: Definition): Problem[] {
  const out = problemList();
  const good: Record<string, ImageAsset> = {};
  const { brands, languages } = definition.manifest;
  for (const [key, image] of Object.entries(definition.images)) {
    const file = isRecord(image) && typeof image['file'] === 'string' ? image['file'] : `images/${key}.json`;
    const shape = shapeProblems(image);
    if (shape.length > 0) {
      const more = shape.length > 1 ? ` It has ${shape.length - 1} more shape problem${shape.length > 2 ? 's' : ''}.` : '';
      out.push(error('IR817', `The image "${key}" ${shape[0]}.${more}`, file, 'An image has "kind": "image", a "name", a "licence", and "variants" with a "default" that gives a "file" (its sha256), a "width" and a "height". It also has either "alt" (the key of a shared word) or "decorative": true.'));
      continue;
    }
    good[key] = image;
    for (const [variantKey, variant] of Object.entries(image.variants)) {
      const at = `${file}: variants.${variantKey}`;
      if (variantKey !== 'default' && !brands.includes(variantKey) && !brands.some(brand => sideOf(definition, brand, 'dark') !== undefined && darkPictureKey(brand) === variantKey)) {
        out.push(error('IR823', `The image "${key}" has a variant for "${variantKey}", which is not a brand.`, at, `Name a brand (${quoteList(brands)}) or "default". The default variant is what every other brand shows.`));
      }
      const stored = Object.hasOwn(definition.assetFiles, variant.file) ? definition.assetFiles[variant.file] : undefined;
      if (stored === undefined) {
        out.push(error('IR818', `The image "${key}" has a variant "${variantKey}" whose file ${variant.file.slice(0, 12)} is not stored.`, `${at}.file`, 'Upload the file first with PUT /assets/files, then give its sha256 as the variant "file".'));
        continue;
      }
      const named = extname(stored.path).slice(1);
      const read = readImage(variant.file, stored.path);
      if (!IMAGE_TYPES.some(type => type === named) || read.type !== named) {
        out.push(error('IR819', `The image "${key}" has a variant "${variantKey}" whose file ${variant.file.slice(0, 12)} is not a readable ${IMAGE_TYPES.some(type => type === named) ? named.toUpperCase() : 'PNG, JPEG, WebP, AVIF or SVG'} image.`, `${at}.file`, 'Use a PNG, JPEG, WebP, AVIF or SVG file, whole, as it was exported.'));
      } else if (read.unsafe !== undefined) {
        out.push(error('IR820', `The image "${key}" has a variant "${variantKey}" whose SVG ${read.unsafe}.`, `${at}.file`, 'Export the SVG again with only plain shapes, paths, gradients and links to its own parts (#id). Remove scripts, event attributes (such as onclick), styles, and anything that points at another address.'));
      }
    }
    const decorative = image.decorative === true;
    if (decorative === (image.alt !== undefined)) {
      out.push(error('IR821', decorative ? `The image "${key}" has alt text and is also marked decorative. It can be only one.` : `The image "${key}" has no alt text and is not marked decorative.`, file, decorative ? 'Take out "alt" if the picture is only decoration, or take out "decorative" if it means something.' : 'Add "alt": the key of a shared word that says what the picture shows, with its words in every language. Or add "decorative": true if a screen reader should skip it.'));
    } else if (image.alt !== undefined) {
      const alt = image.alt;
      const missing = languages.filter(language => {
        const word = ownValue(ownValue(definition.words, language), alt);
        return typeof word !== 'string' || word.trim() === '';
      });
      if (missing.length > 0) {
        out.push(error('IR822', `The alt text "${alt}" of the image "${key}" is missing in ${quoteList(missing)}.`, `${file}: alt`, `Add "${alt}" to ${missing.map(language => `words/${language}.json`).join(' and ')}, as plain text saying what the picture shows.`));
      }
    }
  }
  const names = Object.keys(good);
  for (const use of imageUses(definition)) {
    if (use.name === undefined || Object.hasOwn(good, use.name)) continue;
    const near = closestIn(definition, use.name, names);
    out.push(error('IR824', `"${use.card}" asks for the image "${use.name}", which is not registered.`, use.file, near.length > 0 ? `Use a registered image. The closest ${near.length === 1 ? 'is' : 'are'} ${quoteList(near)}. Or register "${use.name}" first.` : `Register "${use.name}" first (its file, then its entry), or use one of ${quoteList(names)}.`));
  }
  return out;
}
