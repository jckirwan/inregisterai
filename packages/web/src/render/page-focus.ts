/**
 * Where focus goes when a page takes the place of another in the same element (0134, WCAG 2.4.3). The browser moves focus and
 * says the new page's title when it loads a page. A site that changes page without a load does neither: what was pressed is gone,
 * or is still in the bar round the page, and a screen reader says nothing. So focus goes to the new page's own title, its rank 1
 * heading, or to the page when it has none.
 *
 * Focus is moved only for a person who was moving: it was on a link, or on something that went with the old page, or nowhere. A
 * person typing in a field outside the page, or using a tab of the site's own that changes it, is left where they are. So is focus
 * that something in the new page took as it was drawn, such as a field given back what was typed. The page is not scrolled.
 */
import { deepFocus, moveFocus } from '../quiet-focus.ts';

/** What a node sits in: its parent, or the host of the part it is at the top of (0051). */
const outOf = (node: Node): Node | null => node.parentNode ?? (node as Partial<ShadowRoot>).host ?? null;

function within(node: Node | null, root: Node): boolean {
  for (let at = node; at !== null; at = outOf(at)) if (at === root) return true;
  return false;
}

/** The page's own title, looked for inside its parts too. One that is out of reach, as in a closed window, does not count. */
function titleIn(root: ParentNode): HTMLElement | undefined {
  const title = [...root.querySelectorAll('h1')].find(one => one.closest('[inert],[hidden],dialog:not([open])') === null);
  if (title !== undefined) return title;
  for (const part of root.querySelectorAll('[data-ir-part]')) {
    const found = part.shadowRoot === null ? undefined : titleIn(part.shadowRoot);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Gives focus to something that is no control, which takes it only for this. */
function focusOnce(to: HTMLElement): void {
  if (!to.hasAttribute('tabindex')) {
    to.setAttribute('tabindex', '-1');
    to.addEventListener('blur', () => to.removeAttribute('tabindex'), { once: true });
  }
  moveFocus(to, { preventScroll: true });
}

/**
 * Asked before another page is drawn into `target`: whether the person was moving there is read now, while what they pressed is
 * still on the page. The answer is called once it is drawn. `there` says whether that page is still the one shown.
 */
export function followMove(target: HTMLElement): (there: () => boolean) => void {
  const doc = target.ownerDocument;
  const from = deepFocus(doc);
  const nowhere = (at: Element | null): boolean => at === null || at === doc.body || at === doc.documentElement;
  if (!nowhere(from) && !within(from, target) && from?.closest('a[href]') === null) return () => {};
  return there => {
    // A link in an open window closes it a moment after the press, which gives focus back to what opened the window. This is after that.
    setTimeout(() => {
      if (!there() || !target.isConnected) return;
      const now = deepFocus(doc);
      if (now !== null && !nowhere(now) && now !== target && within(now, target)) return;
      focusOnce(titleIn(target) ?? target);
    });
  };
}
