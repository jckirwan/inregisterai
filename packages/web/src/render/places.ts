/**
 * The places a page keeps for the site's own content (0106): an `outlet` written by a page itself, such as the middle of a
 * shell. Each is one element per drawn page and name, made once and kept, so what the site puts in it stays while the page
 * is brought up to date. The runtime never adds to it, takes from it or moves its children.
 */
export const PLACE = 'data-ir-place';

const places = new WeakMap<Element, Map<string, HTMLElement>>();

/** Whether an element sits inside a place under `root`, so it is the site's own and not the page's. */
export function inPlace(element: Element, root: ParentNode): boolean {
  const place = element.parentElement?.closest(`[${PLACE}]`);
  return place !== null && place !== undefined && place !== root && root.contains(place);
}

/**
 * The element of the place called `name` on the page drawn into `target`. It may be asked for before the page is drawn: the
 * page then puts this same element where its outlet is.
 */
export function pagePlace(target: HTMLElement, name: string, adopted?: HTMLElement): HTMLElement {
  let held = places.get(target);
  if (held === undefined) places.set(target, (held = new Map()));
  let place = held.get(name);
  if (place === undefined) {
    // A server's page already holds it, perhaps with what the server put inside.
    // One the drawer made has a number too, and comes before anything that only says it is a place.
    const said = adopted === undefined ? [...target.querySelectorAll<HTMLElement>(`div[${PLACE}="${name}"]`)].filter(one => !inPlace(one, target)) : [];
    place = adopted ?? said.find(one => one.hasAttribute('data-ir-made')) ?? said[0];
    if (place === undefined) {
      place = document.createElement('div');
      place.setAttribute(PLACE, name);
    }
    held.set(name, place);
  }
  return place;
}
