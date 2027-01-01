import { partAt, setAttr, truth, type Behaviour } from './behaviour.ts';

/** What may cut words or content: a clamp of lines, or a box folded at a height. */
const CUTS = '[class*="ir-clamp-"], .ir\\:ir-fold';

/** Whether anything in the part is cut now. With nothing measured, as with no layout, it counts as cut, so the button stays. */
function isCut(panel: HTMLElement): boolean {
  if (panel.getClientRects().length === 0) return true;
  const held = [...(panel.matches(CUTS) ? [panel] : []), ...panel.querySelectorAll<HTMLElement>(CUTS)];
  return held.some(one => one.scrollHeight > one.clientHeight + 1 || one.scrollWidth > one.clientWidth + 1);
}

/**
 * `unfold-cut`: a button that unfolds one part which cuts its words or content, drawn only while something is cut. A press
 * raises `expand` with the open value it asks for; the page sets `open`. It keeps `aria-expanded` and `aria-controls` on the
 * button's control true, takes the cut off the part while open, and hides the button while nothing is cut. Focus that
 * reaches into a folded box asks to open it, so nothing with focus is ever out of sight.
 */
export const behaviour: Behaviour = {
  name: 'unfold-cut',
  attach(context) {
    const { element } = context;
    let open = false;
    let panel: HTMLElement | null = null;
    let sizes: ResizeObserver | undefined;
    let words: MutationObserver | undefined;
    const measure = (): void => {
      if (panel === null || open) return;
      // A button with focus is left where it is: taking it away would lose the person's place.
      element.hidden = !isCut(panel) && !element.contains(element.ownerDocument.activeElement);
    };
    const press = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      context.raise('expand', { open: !open });
    };
    const entered = (event: Event): void => {
      if (open) return;
      const target = event.target as HTMLElement;
      const box = target.closest<HTMLElement>('.ir\\:ir-fold');
      if (box === null || panel === null || !panel.contains(box)) return;
      const [at, within] = [target.getBoundingClientRect(), box.getBoundingClientRect()];
      if (at.bottom > within.bottom + 1 || at.top < within.top - 1) context.raise('expand', { open: true });
    };
    const watch = (next: HTMLElement | null): void => {
      if (next === panel) return;
      sizes?.disconnect();
      words?.disconnect();
      panel?.removeEventListener('focusin', entered);
      panel = next;
      if (panel === null) return;
      panel.addEventListener('focusin', entered);
      if (typeof ResizeObserver === 'function') {
        sizes = new ResizeObserver(measure);
        sizes.observe(panel);
      }
      // New words may be cut or fit without the box changing size.
      if (typeof MutationObserver === 'function') {
        words = new MutationObserver(measure);
        words.observe(panel, { childList: true, characterData: true, subtree: true });
      }
    };
    element.addEventListener('click', press);
    return {
      update(reads) {
        open = truth(reads['open']);
        watch(partAt(element, reads['panel']));
        const control = context.control();
        setAttr(control, 'aria-expanded', String(open));
        setAttr(control, 'aria-controls', panel?.id);
        if (panel === null) return;
        const folds = [...(panel.matches('.ir\\:ir-fold') ? [panel] : []), ...panel.querySelectorAll<HTMLElement>('.ir\\:ir-fold')];
        for (const box of folds) {
          box.toggleAttribute('data-ir-folded', !open);
          if (!open) {
            box.scrollTop = 0;
            // Held shut, it does not scroll, so it is no stop for Tab.
            box.removeAttribute('tabindex');
          }
        }
        if (open) panel.style.setProperty('--ir-unfold', 'none');
        else panel.style.removeProperty('--ir-unfold');
        measure();
      },
      detach() {
        element.removeEventListener('click', press);
        element.hidden = false;
        watch(null);
      },
    };
  },
};
