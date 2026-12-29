/**
 * Drawing a block before it is on the page (issue 184). Kept apart from `base.ts`, so the page drawer can ask for it without
 * loading the blocks' base class, which needs a DOM to load: a page's fingerprint, for one, is worked out with no DOM at all.
 */

/** The key of the method on every coded block that draws it off the page. */
export const EARLY = Symbol('ir-draw-early');

/** The key of the method on every coded block that draws it again when the language or region around it has changed. */
export const MOVED = Symbol('ir-language-moved');

/** The key of the method on every coded block that gives the classes it has put on its own tag. */
export const PAINTED = Symbol('ir-painted');

/**
 * Draws a coded block before it goes on the page, in the language given and for the locale given (the language with the page's region), so going on the page changes nothing in it.
 * Anything that is not a coded block, or a block already drawn or on the page, is left as it is.
 */
export function drawEarly(element: Element, language?: string, locale?: string): void {
  const draw: unknown = Reflect.get(element, EARLY);
  if (typeof draw === 'function') (draw as (language: string | undefined, locale: string | undefined) => void).call(element, language, locale);
}

/** Draws again each coded block under `root` that wrote a value in another language, or for another region, than it now stands in. */
export function redrawMoved(root: Element): void {
  for (const element of root.querySelectorAll('*')) {
    const draw: unknown = Reflect.get(element, MOVED);
    if (typeof draw === 'function') (draw as () => void).call(element);
  }
}
