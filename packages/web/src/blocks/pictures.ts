import { pictureAddressProblem } from '../address.ts';
import { currentDefinition } from '../defaults.ts';
import type { WebDefinition, WebImage } from '../definition.ts';

/** The words for one language, falling back to the language without its region (`pt` for `pt-BR`), then the default language. */
function wordsFor(definition: WebDefinition, language: string): Readonly<Record<string, unknown>> {
  const words = definition.words;
  return words[language] ?? words[language.split('-')[0] ?? ''] ?? words[definition.manifest.defaultLanguage] ?? {};
}

function pass(target: Element, name: string, value: string | number | undefined): void {
  if (value === undefined || value === '') target.removeAttribute(name);
  else target.setAttribute(name, String(value));
}

/** What `registeredPictures` gives: the pictures to draw, or why there are none. */
export type Pictures = { readonly pictures: HTMLImageElement[] } | { readonly missing: 'name' | 'alt' };

/**
 * The pictures of a registered image, one for each brand that has its own, each with its size and its alt text in the
 * language given. Shared by every block that draws a registered image (`image`, and pictures inside `rich-text`), so a
 * picture is drawn the same way wherever it appears.
 *
 * With one picture it is always shown. With several, the brand's own stylesheet shows the one the brand has, so a page
 * drawn on a server is right for every brand. `shape` is the classes each picture takes. An image that is not
 * registered, or has no alt text in this language and is not decorative, gives no pictures and says what is missing.
 */
export function registeredPictures(name: string, language: string, shape: string, raise?: (event: 'load' | 'error') => void): Pictures {
  const definition = currentDefinition();
  const items = definition?.images?.items;
  const image: WebImage | undefined = items !== undefined && Object.hasOwn(items, name) ? items[name] : undefined;
  if (definition === undefined || image === undefined) return { missing: 'name' };
  const word = image.alt === undefined ? undefined : wordsFor(definition, language)[image.alt];
  const alt = image.decorative === true ? '' : typeof word === 'string' ? word : '';
  if (image.decorative !== true && alt === '') return { missing: 'alt' };
  const keys = Object.keys(image.variants);
  return {
    pictures: keys.map(key => {
      const variant = image.variants[key];
      const picture = document.createElement('img');
      picture.className = keys.length > 1 ? `ir-img-${name}-${key} ${shape} ir:max-w-full` : `ir:block ${shape} ir:max-w-full`;
      picture.alt = alt;
      picture.loading = 'lazy';
      picture.decoding = 'async';
      if (raise !== undefined) {
        picture.addEventListener('load', () => raise('load'));
        picture.addEventListener('error', () => raise('error'));
      }
      pass(picture, 'width', variant?.width);
      pass(picture, 'height', variant?.height);
      pass(picture, 'src', variant?.url);
      return picture;
    }),
  };
}

/** A picture from content, as the image block's `picture` and a rich text picture take it (0031). */
export interface ContentPicture {
  /** A full `https:` address on a host listed in `pictureHosts`. */
  readonly src: string;
  /** What the picture shows, in the page's language. Required. */
  readonly alt: string;
  /** The picture's size in pixels, so the page keeps room for it while it loads. */
  readonly width?: number;
  readonly height?: number;
}

/** What `contentPicture` gives: the picture to draw, or what is wrong with it, in plain words. */
export type ContentPictures = { readonly pictures: HTMLImageElement[] } | { readonly missing: 'picture' | 'alt'; readonly why: string };

/**
 * The picture for a content picture (0031), shared by `image` and `rich-text`. Its address must be `https:` on a host the
 * definition lists in `pictureHosts`, and its alt text must not be blank. Anything else gives no picture and says why.
 */
export function contentPicture(given: unknown, shape: string, raise?: (event: 'load' | 'error') => void): ContentPictures {
  const picture = typeof given === 'object' && given !== null && !Array.isArray(given) ? (given as Readonly<Record<string, unknown>>) : {};
  const src = typeof picture['src'] === 'string' ? picture['src'] : '';
  const alt = typeof picture['alt'] === 'string' ? picture['alt'].trim() : '';
  const problem = src === '' ? 'has no address' : pictureAddressProblem(src, currentDefinition()?.manifest.pictureHosts ?? []);
  if (problem !== undefined) return { missing: 'picture', why: `whose address ${problem}. Only https: addresses on the hosts in pictureHosts are drawn` };
  if (alt === '') return { missing: 'alt', why: 'with no alt text. A picture from content always needs alt text' };
  const element = document.createElement('img');
  element.className = `ir:block ${shape} ir:max-w-full`;
  element.alt = alt;
  element.loading = 'lazy';
  element.decoding = 'async';
  if (raise !== undefined) {
    element.addEventListener('load', () => raise('load'));
    element.addEventListener('error', () => raise('error'));
  }
  const size = (value: unknown): number | undefined => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined);
  pass(element, 'width', size(picture['width']));
  pass(element, 'height', size(picture['height']));
  pass(element, 'src', src.trim());
  return { pictures: [element] };
}

/** Where a held picture keeps its address while it is out of sight. */
export const HELD_SRC = 'data-ir-src';

/**
 * Holds or gives back the address of every picture under `root`. A block that hides part of itself (a tab panel, a closed full
 * view) calls it each time that part is hidden or shown.
 *
 * A lazy picture that is out of sight never comes into view, so it never loads, and anything that waits for every picture on the
 * page (a test, a print, a screenshot) would wait for ever. So while it is hidden it keeps its address in `data-ir-src`, not `src`:
 * with no address a picture is complete at once. When `root` is shown, each picture gets its address back and loads. A picture
 * that has been shown once is kept in `shown` and never held again, because it has loaded, or is loading.
 */
export function holdPictures(root: ParentNode, hidden: boolean, shown: WeakSet<Element>): void {
  for (const picture of root.querySelectorAll('img')) {
    const held = picture.getAttribute(HELD_SRC);
    if (!hidden) {
      if (held !== null) {
        picture.setAttribute('src', held);
        picture.removeAttribute(HELD_SRC);
      }
      shown.add(picture);
      continue;
    }
    const src = picture.getAttribute('src');
    if (src === null || shown.has(picture)) continue;
    picture.setAttribute(HELD_SRC, src);
    picture.removeAttribute('src');
  }
}
