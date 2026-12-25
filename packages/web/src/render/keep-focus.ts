/**
 * Where focus goes when the part that holds it is taken off the page by `when` or `each` (WCAG 2.4.3, issue 375). Left alone,
 * the browser puts it on the body, and a person using the keyboard starts again from the top.
 *
 * The way out from the focused element is noted before the page is walked: for each thing it sat in, what came after it and
 * what came before. If it has gone, focus moves to the first thing to press after where it was, or else the last one before,
 * looking no further out than it must.
 */
import { tabbable } from '../behaviours/behaviour.ts';

interface Level {
  readonly inside: Element | ShadowRoot;
  readonly after: readonly Element[];
  readonly before: readonly Element[];
}

/** The element that has focus, looked for inside parts too (0051). */
function deepFocus(doc: Document): Element | null {
  let at = doc.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

const parentOf = (node: Node): Node | null => node.parentNode ?? (node as Partial<ShadowRoot>).host ?? null;

/** Off the page, or on its way off: a part playing its `leave` step is out of reach. */
function gone(node: Node): boolean {
  if (!node.isConnected) return true;
  for (let at: Node | null = node; at !== null; at = parentOf(at)) if (at instanceof Element && at.hasAttribute('data-ir-leaving')) return true;
  return false;
}

/** The things to press in an element, in order, those inside parts too. */
function reachable(element: Element): HTMLElement[] {
  if (element.shadowRoot !== null) return [...element.shadowRoot.children].flatMap(reachable);
  if (element.querySelector('[data-ir-part]') !== null || element.matches('[data-ir-part]')) return [...element.children].flatMap(reachable);
  // `tabbable` looks inside only, so the element itself is asked for from its parent.
  const parent = element.parentNode as Element | null;
  return parent === null ? tabbable(element) : tabbable(parent).filter(one => element.contains(one));
}

/** Notes where focus is in `root`. The answer is called once the page is walked, and moves focus only if it was lost. */
export function keepFocus(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  const held = deepFocus(doc);
  const levels: Level[] = [];
  for (let at: Node | null = held; at !== null && at !== root; at = parentOf(at)) {
    const inside = at.parentNode;
    if (inside === null || !(at instanceof Element)) continue;
    const siblings = [...(inside as Element).children];
    const place = siblings.indexOf(at);
    levels.push({ inside: inside as Element | ShadowRoot, after: siblings.slice(place + 1), before: siblings.slice(0, place).reverse() });
  }
  let within = false;
  for (let at: Node | null = held; at !== null; at = parentOf(at)) if (at === root) within = true;
  if (!within || held === root) return () => {};
  return () => {
    if (held === null || !gone(held)) return;
    const now = deepFocus(doc);
    // What the press did may have put focus somewhere already, such as in a window it opened.
    if (now !== null && now !== doc.body && now !== held && !gone(now)) return;
    const takes = (one: HTMLElement): boolean => {
      one.focus();
      return deepFocus(doc) === one;
    };
    for (const { inside, after, before } of levels) {
      if (gone(inside)) continue;
      const near = (all: readonly Element[]): readonly Element[] => all.filter(one => one.parentNode !== null && !gone(one));
      if (near(after).some(one => reachable(one).some(takes))) return;
      if (near(before).some(one => reachable(one).reverse().some(takes))) return;
    }
  };
}
