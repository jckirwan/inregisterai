/**
 * Adopting a page a server drew (issue 184). The runtime makes a page's elements in one order, the same on a server and in
 * the browser, since the same code draws the same page from the same definition. A page drawn by `renderPageToHtml` marks each
 * element the runtime made with its place in that order, `data-ir-made="17"`, and nothing else: a block's own inner elements
 * carry no mark. When the browser's runtime takes the page over, it makes the page's pieces as it always does, but each piece
 * that would make an element takes the server's element with the next number in its place. So the page keeps every element,
 * and nothing is taken out or put back, wherever a block has put what it holds (a tab panel, a region of its own).
 *
 * If anything does not match, such as a server that drew an older definition, the adoption is broken, and the page drawer
 * draws the page fresh, as it did before, keeping what a person typed.
 */

import { PLACE } from './places.ts';

/** The mark on each element the runtime made, in HTML a server drew: its place in the order the runtime made them. */
export const MADE = 'data-ir-made';

/** Each element the runtime made, with its place in the order its drawing made them. A server writes these in the HTML. */
const made = new WeakMap<Element, number>();

/** Counts the elements one drawing has made, in order. */
export interface MadeCount {
  made: number;
}

/** Notes an element the runtime made, as the next one of its drawing. */
export function noteMade(counter: MadeCount, element: Element): void {
  made.set(element, counter.made);
  counter.made += 1;
}

/** Marks each element under `root` that the runtime made with its place in the order, for a page drawn on a server. Inside parts too. */
export function markMade(root: ParentNode): void {
  for (const element of root.querySelectorAll('*')) {
    const place = made.get(element);
    if (place !== undefined) element.setAttribute(MADE, String(place));
    if (element.shadowRoot !== null) markMade(element.shadowRoot);
  }
}

export interface Adoption {
  /** The server's element for the next element the runtime makes, when it is the kind asked for. Otherwise nothing, and the adoption is broken. */
  take(tag: string): HTMLElement | undefined;
  /** Whether an element is one of those the runtime takes, by its number. */
  holds(element: Element): boolean;
  /** Every marked element was taken, in order, each the kind asked for. */
  done(): boolean;
}

/** Every marked element under `root`, by its place, inside parts' shadow roots too. */
function marked(root: ParentNode, found: Map<number, HTMLElement>): Map<number, HTMLElement> {
  // A page has a few places at most, so they are found once, and not looked for above every element.
  // Each is an element of the runtime's own, with a number. A mark on anything else is not to be believed.
  const places = [...root.querySelectorAll(`div[${PLACE}][${MADE}]`)];
  for (const element of root.querySelectorAll<HTMLElement>(`[${MADE}]`)) {
    // What sits in a place for the site's content (0106) is not this page's, such as a page drawn inside it.
    if (places.some(place => place !== element && place.contains(element))) continue;
    const place = Number(element.getAttribute(MADE));
    if (Number.isInteger(place)) found.set(place, element);
  }
  for (const element of root.querySelectorAll('[data-ir-part]')) if (element.shadowRoot !== null) marked(element.shadowRoot, found);
  return found;
}

/** The server's page in `target`, to adopt. Nothing when it has no marked element, as a page no runtime drew. */
export function adoption(target: HTMLElement): Adoption | undefined {
  const found = marked(target, new Map());
  if (found.size === 0) return undefined;
  let broken = false;
  let next = 0;
  return {
    take(tag) {
      const element = found.get(next);
      next += 1;
      if (broken || element === undefined || element.localName !== tag) {
        broken = true;
        return undefined;
      }
      return element;
    },
    holds: element => element.hasAttribute(MADE) && found.get(Number(element.getAttribute(MADE))) === element,
    done: () => !broken && next === found.size,
  };
}
