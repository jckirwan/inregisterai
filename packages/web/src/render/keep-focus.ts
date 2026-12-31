/**
 * Where focus goes when the part that holds it is taken off the page by `when` or `each` (WCAG 2.4.3, issue 375). Left alone,
 * the browser puts it on the body, and a person using the keyboard starts again from the top.
 *
 * The way out from the focused element is noted before the page is walked: for each thing it sat in, what came after it and
 * what came before. If it has gone:
 *
 * - Something new took its place, as when an open item replaces its list: focus goes to the first thing to press in it, and
 *   what was left is remembered.
 * - What was left is drawn again in that place, as when the person goes back: focus goes to the same item, known by its
 *   place and its `each` key. If that item has gone, to the next one that was with it, or else the one before.
 * - Nothing took its place: focus goes to the first thing to press after where it was, or else the last one before,
 *   looking no further out than it must.
 */
import { deepFocus, moveFocus } from '../quiet-focus.ts';
import { tabbable } from '../behaviours/behaviour.ts';

interface Level {
  readonly inside: Element | ShadowRoot;
  readonly after: readonly Element[];
  readonly before: readonly Element[];
}

/** Each block's place in the page tree with its `each` keys, so one drawn again is known as the same one (0053). */
export const addresses = new WeakMap<Element, string>();

/** What had focus before the last walk, for what a walk takes off the page before anyone could note it. */
export const heldBefore = new WeakMap<Document, Element>();

/** Where an element is, so one drawn again in its place is found (`focus-restore`). */
export interface Spot {
  readonly address: string;
  readonly nth: number;
}

export function spotOf(element: Element): Spot | undefined {
  for (let at: Node | null = element; at !== null; at = parentOf(at)) {
    if (!(at instanceof Element)) continue;
    const address = addresses.get(at);
    if (address !== undefined) return { address, nth: Math.max(0, reachable(at).indexOf(element as HTMLElement)) };
  }
  return undefined;
}

/** The thing to press now standing where `spot` was, if the page drew one. */
export function atSpot(doc: Document, { address, nth }: Spot): HTMLElement | undefined {
  const all = withinOf(doc.body);
  const block = all.find(one => addresses.get(one) === address && !gone(one));
  const found = block === undefined ? [] : reachable(block);
  return found[nth] ?? found[0];
}

/** One replacement that took focus away: what left, the pressed one first, and which of its things to press held focus. */
export interface Way {
  readonly left: readonly string[];
  readonly nth: number;
}

/** How many replacements a drawing remembers, one inside another. */
const WAYS = 8;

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

/** An element and all it holds, those inside parts too. */
function withinOf(element: Element): Element[] {
  return [element, ...[...(element.shadowRoot ?? element).children].flatMap(withinOf)];
}

/** What is in a level now that was not there before, between what stayed before it and what stayed after it. */
function arrived({ inside, before, after }: Level): Element[] {
  const now = [...inside.children];
  const stayed = (one: Element): boolean => one.parentNode === inside && !gone(one);
  const last = before.find(stayed);
  const next = after.find(stayed);
  const from = last === undefined ? 0 : now.indexOf(last) + 1;
  const to = next === undefined ? now.length : now.indexOf(next);
  return now.slice(from, to).filter(one => !before.includes(one) && !after.includes(one) && !gone(one));
}

/** Notes where focus is in `root`. The answer is called once the page is walked, and moves focus only if it was lost. */
export function keepFocus(root: HTMLElement, ways: Way[]): () => void {
  const doc = root.ownerDocument;
  const held = deepFocus(doc);
  if (held !== null && held !== doc.body) heldBefore.set(doc, held);
  else heldBefore.delete(doc);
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
  let block: Element | undefined;
  for (let at: Node | null = held; at !== null && at !== root && block === undefined; at = parentOf(at)) if (at instanceof Element && addresses.has(at)) block = at;
  const address = block === undefined ? undefined : addresses.get(block);
  const nth = block === undefined ? 0 : Math.max(0, reachable(block).indexOf(held as HTMLElement));
  return () => {
    if (held === null || !gone(held)) return;
    const now = deepFocus(doc);
    // What the press did may have put focus somewhere already, such as in a window it opened.
    if (now !== null && now !== doc.body && now !== held && !gone(now)) return;
    const takes = (one: HTMLElement): boolean => {
      moveFocus(one);
      return deepFocus(doc) === one;
    };
    for (const [depth, level] of levels.entries()) {
      const { inside, after, before } = level;
      if (gone(inside)) continue;
      const fresh = arrived(level);
      if (fresh.length > 0) {
        if (goBack(fresh, takes)) return;
        if (address !== undefined) remember(depth, address);
        if (fresh.some(one => reachable(one).some(takes))) return;
      }
      const near = (all: readonly Element[]): readonly Element[] => all.filter(one => one.parentNode !== null && !gone(one));
      if (near(after).some(one => reachable(one).some(takes))) return;
      if (near(before).some(one => reachable(one).reverse().some(takes))) return;
    }
  };

  /** Keeps what left with the pressed one, nearest first: what came after it, then what came before. */
  function remember(depth: number, pressed: string): void {
    const together = levels.slice(0, depth + 1).flatMap(({ after, before }) => [...after, ...before]);
    const left = [pressed, ...together.filter(gone).flatMap(withinOf).flatMap(one => addresses.get(one) ?? [])];
    ways.push({ left, nth });
    if (ways.length > WAYS) ways.shift();
  }

  /** When what arrived is what an earlier replacement took away, focus goes back to where the person was in it. */
  function goBack(fresh: readonly Element[], takes: (one: HTMLElement) => boolean): boolean {
    const here = new Map<string, Element>();
    for (const one of fresh.flatMap(withinOf)) {
      const at = addresses.get(one);
      if (at !== undefined) here.set(at, one);
    }
    for (let index = ways.length - 1; index >= 0; index -= 1) {
      const { left, nth: which } = ways[index] as Way;
      for (const [place, address] of left.entries()) {
        const found = here.get(address);
        if (found === undefined) continue;
        const all = reachable(found);
        const one = place === 0 ? (all[which] ?? all[0]) : all[0];
        if (one === undefined || !takes(one)) continue;
        // Newer ones were inside what has now been left.
        ways.length = index;
        return true;
      }
    }
    return false;
  }
}
