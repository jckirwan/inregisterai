/**
 * Drawing a block before it is on the page (issue 184). Kept apart from `base.ts`, so the page drawer can ask for it without
 * loading the blocks' base class, which needs a DOM to load: a page's fingerprint, for one, is worked out with no DOM at all.
 */

/** The key of the method on every coded block that draws it off the page. */
export const EARLY = Symbol('ir-draw-early');

/**
 * Draws a coded block before it goes on the page, in the language given, so going on the page changes nothing in it.
 * Anything that is not a coded block, or a block already drawn or on the page, is left as it is.
 */
export function drawEarly(element: Element, language?: string): void {
  const draw: unknown = Reflect.get(element, EARLY);
  if (typeof draw === 'function') (draw as (language: string | undefined) => void).call(element, language);
}
