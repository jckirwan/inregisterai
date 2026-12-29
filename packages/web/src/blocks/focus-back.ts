import { deepFocus, moveFocus } from '../quiet-focus.ts';
import { tabbable } from '../behaviours/behaviour.ts';
import { holdsFocus, rootOf } from './root.ts';

/** What an element sits in: its parent, or the host of the part it is at the top of. */
function outOf(element: Element): HTMLElement | null {
  return element.parentElement ?? ((element.getRootNode() as Partial<ShadowRoot>).host as HTMLElement | undefined) ?? null;
}

/**
 * Where focus may go when a window closes (issue 375, WCAG 2.4.3). The browser puts it back on what opened the window, but that
 * may be gone or out of sight by then, such as an item of a menu that has closed. So the way out from it is noted as the window
 * opens: what opened it, then, for each thing it sat in, the button that shows that thing and whatever else is in it. From a part
 * with a shadow root of its own (0051) the way goes on out through the part's host, and each id is looked up in the tree it is in.
 */
export function focusBack(opener: Element | null, window: Element): () => void {
  if (!(opener instanceof HTMLElement) || opener === opener.ownerDocument.body) return () => {};
  const doc = opener.ownerDocument;
  const around: { readonly inside: HTMLElement; readonly buttons: readonly HTMLElement[] }[] = [];
  let tree: Document | ShadowRoot | undefined;
  let naming: readonly HTMLElement[] = [];
  for (let inside = outOf(opener); inside !== null && inside !== doc.body; inside = outOf(inside)) {
    const own = rootOf(inside);
    if (own !== tree) naming = [...own.querySelectorAll<HTMLElement>('[aria-controls]')];
    tree = own;
    // A button says what it shows with aria-controls, and a menu names its button with aria-labelledby.
    const controls = inside.id === '' ? [] : naming.filter(one => (one.getAttribute('aria-controls') ?? '').split(/\s+/).includes(inside.id));
    const named = inside.getAttribute('role') === 'menu' ? own.getElementById(inside.getAttribute('aria-labelledby') ?? '') : null;
    around.push({ inside, buttons: named === null ? controls : [...controls, named] });
  }
  const takes = (one: HTMLElement): boolean => {
    if (!one.isConnected || one.closest('[inert]') !== null) return false;
    moveFocus(one);
    return deepFocus(doc) === one;
  };
  return () => {
    const at = deepFocus(doc);
    // Focus that is somewhere a person can see is left where it is. The closed window may still be fading out, so it does not count.
    if (at instanceof HTMLElement && at !== doc.body && !holdsFocus(window) && (typeof at.checkVisibility !== 'function' || at.checkVisibility({ visibilityProperty: true }))) return;
    if (takes(opener)) return;
    for (const { inside, buttons } of around) {
      if (buttons.some(takes)) return;
      if (inside.isConnected && tabbable(inside).some(takes)) return;
    }
  };
}
