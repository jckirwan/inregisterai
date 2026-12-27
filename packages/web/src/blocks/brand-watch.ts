/**
 * Draws again the atoms that read brand settings in script (`drawsOnBrand`), such as a chart on a canvas. A look written
 * as CSS follows the brand by itself and needs none of this.
 *
 * A brand changes when a followed registry hands over a newer one (`follow.ts` raises `ir-brand` once the site has taken
 * it), when `data-brand` or `data-color-scheme` changes, when the reader turns dark or more contrast on or off, or when the site says so by raising `ir-brand` on the document itself.
 */
export const BRAND_EVENT = 'ir-brand';

/** Raises the event once the site has had a turn to apply what it was handed. On a server it does nothing. */
export function brandChanged(): void {
  if (typeof document === 'undefined') return;
  setTimeout(() => document.dispatchEvent(new CustomEvent(BRAND_EVENT)), 0);
}

interface Reader {
  readonly isConnected: boolean;
}

const readers = new Set<Reader>();
let draw: (reader: Reader) => void = () => undefined;
let watched: Document | undefined;

/** Keeps a connected atom drawn in the brand as it is now. One that has left the page is forgotten at the next change. */
export function watchBrand(reader: Reader, redraw: (reader: Reader) => void): void {
  readers.add(reader);
  draw = redraw;
  if (watched === document) return;
  watched = document;
  const all = (): void => {
    for (const one of readers) {
      if (!one.isConnected) readers.delete(one);
      else draw(one);
    }
  };
  document.addEventListener(BRAND_EVENT, all);
  if (typeof MutationObserver !== 'undefined') new MutationObserver(all).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-brand', 'data-color-scheme'] });
  // A brand's side takes over by the reader's setting alone, with no attribute to watch (0130).
  if (typeof matchMedia === 'function') for (const query of ['(prefers-color-scheme: dark)', '(prefers-contrast: more)']) matchMedia(query).addEventListener?.('change', all);
}
