/**
 * Drawing a block before it is on the page (issue 184). Kept apart from `base.ts`, so the page drawer can ask for it without
 * loading the blocks' base class, which needs a DOM to load: a page's fingerprint, for one, is worked out with no DOM at all.
 */

/** The key of the method on every coded block that draws it off the page. */
export const EARLY: unique symbol = Symbol.for('ir-draw-early') as never;

/** The key of the method on every coded block that draws it again when the language or region around it has changed. */
export const MOVED: unique symbol = Symbol.for('ir-language-moved') as never;

/** The key of the method on every coded block that gives the classes it has put on its own tag. */
export const PAINTED: unique symbol = Symbol.for('ir-painted') as never;

/** The key of the method on every coded block that holds its draws back, or lets them go. */
export const HOLD: unique symbol = Symbol.for('ir-hold-draws') as never;

/** Set on an element the page drawer has taken over and handed all it has. */
export const TAKEN: unique symbol = Symbol.for('ir-taken-over') as never;

/** The draw of a slow block, put off. What it gives back settles once the block has drawn, when it had something to wait for. */
export type Turn = () => Promise<unknown> | undefined;

/**
 * Holds back a block's draws while it is given more than one thing, and draws it once when let go. So a block taken over from a
 * server's page (issue 184) is drawn with all it is handed, never from half of it, which would take out what the server drew.
 * With `turns`, a block that is slow to draw puts its draw there instead, for the page drawer to make a little later.
 */
export function holdDraws(element: Element, held: boolean, turns?: Turn[]): void {
  // Said on the element too, since one not yet defined is drawn only later, with all it was handed by then.
  if (!held) Reflect.set(element, TAKEN, true);
  const hold: unknown = Reflect.get(element, HOLD);
  if (typeof hold === 'function') (hold as (held: boolean, turns?: Turn[]) => void).call(element, held, turns);
}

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
