import { ownValue } from '../own.ts';
import { isSitePath, pictureAddressProblem } from '../address.ts';
import { currentDefinition } from '../defaults.ts';
import type { WebDefinition, WebImage } from '../definition.ts';

/** The words for one language, falling back to the language without its region (`pt` for `pt-BR`), then the default language. */
function wordsFor(definition: WebDefinition, language: string): Readonly<Record<string, unknown>> {
  const words = definition.words;
  return ownValue(words, language) ?? ownValue(words, language.split('-')[0] ?? '') ?? ownValue(words, definition.manifest.defaultLanguage) ?? {};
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
  const word = image.alt === undefined ? undefined : ownValue(wordsFor(definition, language), image.alt);
  const alt = image.decorative === true ? '' : typeof word === 'string' ? word : '';
  if (image.decorative !== true && alt === '') return { missing: 'alt' };
  const keys = Object.keys(image.variants);
  return {
    pictures: keys.map(key => {
      const variant = ownValue(image.variants, key);
      const picture = document.createElement('img');
      picture.className = keys.length > 1 ? `ir-img-${name}-${key.replace('.', '_')} ${shape} ir:max-w-full` : `ir:block ${shape} ir:max-w-full`;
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
  /** A path on this site, or a full `https:` address on a host listed in `pictureHosts`. */
  readonly src: string;
  /** What the picture shows, in the page's language. Required. */
  readonly alt: string;
  /** The picture's size in pixels, so the page keeps room for it while it loads. */
  readonly width?: number;
  readonly height?: number;
}

/** What `contentPicture` gives: the picture to draw, or what is wrong with it, in plain words. */
export type ContentPictures = { readonly pictures: HTMLImageElement[] } | { readonly missing: 'picture' | 'alt'; readonly why: string };

/** Why an address may not be drawn, by the one rule for a file a page shows: a path on this site (0101), or `https:` on a host in `pictureHosts` (0031). */
const fileProblem = (src: string): string | undefined => (isSitePath(src.trim()) ? undefined : pictureAddressProblem(src, currentDefinition()?.manifest.pictureHosts ?? []));

/** What a `data:` address may hold for each part of a page that plays or shows it. None of these can run anything there. */
const DATA = { picture: /^data:image\//i, media: /^data:(?:audio|video)\//i, captions: /^data:text\/vtt[;,]/i } as const;

/**
 * The address of a picture, a recording or a captions file that an atom takes as one setting, or nothing when it may not be drawn, and
 * then the console says why. It is held to the rule of a content picture. A `data:` address of its own kind is drawn too: it is the file itself.
 */
export function fileAddress(block: string, name: string, given: string | null, kind: keyof typeof DATA): string {
  const address = (given ?? '').trim();
  if (address === '' || DATA[kind].test(address)) return address;
  const problem = fileProblem(address);
  if (problem === undefined) return address;
  console.warn(`InRegisterAi: ${block} left out its "${name}", whose address ${problem}. Only a path on this site, or an https: address on the hosts in pictureHosts, is drawn.`);
  return '';
}

/**
 * The picture for a content picture (0031), shared by `image` and `rich-text`. Its address must be a path on this site (0101)
 * or `https:` on a host the definition lists in `pictureHosts`, and its alt text must not be blank. Anything else gives no picture and says why.
 */
export function contentPicture(given: unknown, shape: string, raise?: (event: 'load' | 'error') => void): ContentPictures {
  const picture = typeof given === 'object' && given !== null && !Array.isArray(given) ? (given as Readonly<Record<string, unknown>>) : {};
  const src = typeof picture['src'] === 'string' ? picture['src'] : '';
  const alt = typeof picture['alt'] === 'string' ? picture['alt'].trim() : '';
  const problem = src === '' ? 'has no address' : fileProblem(src);
  if (problem !== undefined) return { missing: 'picture', why: `whose address ${problem}. Only a path on this site, or an https: address on the hosts in pictureHosts, is drawn` };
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
 * that has been shown once is kept in `shown` and never held again, because it has loaded, or is loading. A picture of an image
 * that the brand in force does not show stays held when `root` is shown: `holdOtherBrands` gives it its address (issue 134).
 */
export function holdPictures(root: ParentNode, hidden: boolean, shown: WeakSet<Element>): void {
  for (const picture of root.querySelectorAll('img')) {
    const held = picture.getAttribute(HELD_SRC);
    if (!hidden) {
      if (hiddenByBrand(picture)) continue;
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

/** The element whose brand class says whether it shows: the picture itself, which keeps its class even inside a link. */
function brandBox(picture: Element): Element | undefined {
  return [...picture.classList].some(name => name.startsWith('ir-img-')) ? picture : undefined;
}

/** Whether `picture` is one brand's picture of an image, and the brand in force here does not show it. */
export function hiddenByBrand(picture: Element): boolean {
  const box = brandBox(picture);
  return box !== undefined && box.isConnected && typeof getComputedStyle === 'function' && getComputedStyle(box).display === 'none';
}

/** Whether a picture has its file. Once loaded it keeps it, so it is never held again. */
const hasLoaded = (picture: HTMLImageElement): boolean => picture.getAttribute('src') !== null && picture.complete && picture.naturalWidth > 0;

/** Whether nothing round a picture hides it, such as a hidden tab panel or a shut window. */
function inSight(picture: Element): boolean {
  const check = (picture as Element & { checkVisibility?: () => boolean }).checkVisibility;
  return picture.closest('[hidden]') === null && (typeof check !== 'function' || check.call(picture));
}

/**
 * Holds the address of every picture under `root` that the brand in force does not show, and gives it back to the one it shows
 * (issue 134). An image with a picture for each brand draws them all, and the brand's stylesheet hides all but one. A hidden lazy
 * picture never comes into view, so it would never load, and anything that waits for every picture would wait for ever.
 *
 * With `held` (the block holds all its pictures back, as `loads: false` does), or while something round it hides it, the picture
 * the brand shows stays held: whatever hides it gives the address back when it shows it. A picture that has loaded is left alone.
 */
export function holdOtherBrands(root: ParentNode, held: boolean): void {
  for (const picture of root.querySelectorAll('img')) {
    if (brandBox(picture) === undefined) continue;
    const src = picture.getAttribute('src');
    if (hiddenByBrand(picture)) {
      if (src !== null && !hasLoaded(picture)) {
        picture.setAttribute(HELD_SRC, src);
        picture.removeAttribute('src');
      }
      continue;
    }
    const address = picture.getAttribute(HELD_SRC);
    if (address === null || held || !inSight(picture)) continue;
    picture.setAttribute('src', address);
    picture.removeAttribute(HELD_SRC);
  }
}

/** The blocks that hold pictures of other brands, each with what it does when a brand is chosen. */
const following = new Map<Element, () => void>();
/** The documents and shadow roots watched for a brand being chosen. */
const watchedRoots = new WeakSet<Node>();
let brandWatch: MutationObserver | undefined;

/**
 * Calls `again` each time a brand is chosen in the block's document or shadow root (a `data-brand` changes), while the block is on
 * the page, so the newly chosen brand's picture gets its address. `again` undefined stops following.
 */
export function followBrand(block: Element, again: (() => void) | undefined): void {
  if (again === undefined || !block.isConnected) {
    following.delete(block);
    return;
  }
  following.set(block, again);
  if (typeof MutationObserver !== 'function') return;
  if (brandWatch === undefined) {
    const all = (): void => {
      for (const [one, run] of following) {
        if (one.isConnected) run();
        else following.delete(one);
      }
    };
    brandWatch = new MutationObserver(all);
    // A dark side may have its own picture, and takes over by the reader's setting alone (0130).
    if (typeof matchMedia === 'function') matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', all);
  }
  const root = block.getRootNode();
  if (watchedRoots.has(root)) return;
  watchedRoots.add(root);
  brandWatch.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-brand', 'data-color-scheme'] });
}
