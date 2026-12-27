import { moveFocus } from '../quiet-focus.ts';
import { tabbable } from '../behaviours/behaviour.ts';

/**
 * Where focus may go when a window closes (issue 375, WCAG 2.4.3). The browser puts it back on what opened the window, but that
 * may be gone or out of sight by then, such as an item of a menu that has closed. So the way out from it is noted as the window
 * opens: what opened it, then, for each thing it sat in, the button that shows that thing and whatever else is in it.
 */
export function focusBack(opener: Element | null, window: Element): () => void {
  if (!(opener instanceof HTMLElement) || opener === opener.ownerDocument.body) return () => {};
  const doc = opener.ownerDocument;
  const naming = [...doc.querySelectorAll<HTMLElement>('[aria-controls]')];
  const around: { readonly inside: HTMLElement; readonly buttons: readonly HTMLElement[] }[] = [];
  for (let inside = opener.parentElement; inside !== null && inside !== doc.body; inside = inside.parentElement) {
    // A button says what it shows with aria-controls, and a menu names its button with aria-labelledby.
    const controls = inside.id === '' ? [] : naming.filter(one => (one.getAttribute('aria-controls') ?? '').split(/\s+/).includes(inside.id));
    const named = inside.getAttribute('role') === 'menu' ? doc.getElementById(inside.getAttribute('aria-labelledby') ?? '') : null;
    around.push({ inside, buttons: named === null ? controls : [...controls, named] });
  }
  const takes = (one: HTMLElement): boolean => {
    if (!one.isConnected || one.closest('[inert]') !== null) return false;
    moveFocus(one);
    return doc.activeElement === one;
  };
  return () => {
    const at = doc.activeElement;
    // Focus that is somewhere a person can see is left where it is. The closed window may still be fading out, so it does not count.
    if (at instanceof HTMLElement && at !== doc.body && !window.contains(at) && (typeof at.checkVisibility !== 'function' || at.checkVisibility({ visibilityProperty: true }))) return;
    if (takes(opener)) return;
    for (const { inside, buttons } of around) {
      if (buttons.some(takes)) return;
      if (inside.isConnected && tabbable(inside).some(takes)) return;
    }
  };
}
