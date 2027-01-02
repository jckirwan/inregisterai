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
 *
 * With `inline`, while the words are cut by a clamp of lines the button stands in the last line, after the ellipsis. Open, or
 * over anything else that cuts, it stands where it was put.
 */
export const behaviour: Behaviour = {
  name: 'unfold-cut',
  attach(context) {
    const { element } = context;
    let open = false;
    let panel: HTMLElement | null = null;
    let sizes: ResizeObserver | undefined;
    let words: MutationObserver | undefined;
    let inline = false;
    /** The clamped words that hold room for the button now. */
    let roomed: HTMLElement | undefined;
    /** The button as it was placed. Its block may draw no box of its own, so the button itself is moved. */
    let moved: HTMLElement | undefined;
    const unplace = (): void => {
      if (roomed === undefined) return;
      roomed.removeAttribute('data-ir-more-room');
      roomed.style.removeProperty('--ir-more-width');
      roomed = undefined;
      for (const name of ['translate', 'min-height', 'padding-block']) moved?.style.removeProperty(name);
      element.style.removeProperty('margin-block-start');
    };
    /** Makes room at the end of the last cut line, and stands the button in it. */
    const place = (): void => {
      if (panel === null || element.hidden) return;
      const clamp = '[class*="ir-clamp-"]';
      const held = [...(panel.matches(clamp) ? [panel] : []), ...panel.querySelectorAll<HTMLElement>(clamp)].at(-1);
      const control = context.control();
      // With no layout there is nothing to place by.
      if (held === undefined || control.getBoundingClientRect().width === 0) return;
      const line = Number.parseFloat(getComputedStyle(held).lineHeight) || 24;
      // It stands in a line of words, so it is no taller than one, and never under 24px: a taller one would cover the line above.
      control.style.setProperty('min-height', `${Math.max(24, line)}px`, 'important');
      control.style.setProperty('padding-block', '0', 'important');
      const button = control.getBoundingClientRect();
      roomed = held;
      held.style.setProperty('--ir-more-width', `${button.width}px`);
      held.setAttribute('data-ir-more-room', '');
      const box = held.getBoundingClientRect();
      moved = control;
      // The button is centred on the last line, and what follows keeps its place after the words.
      // Important, as the product's own reset of an atom's margin is.
      element.style.setProperty('margin-block-start', `${box.bottom - (line + button.height) / 2 - element.getBoundingClientRect().top}px`, 'important');
      control.style.translate = `${context.rightToLeft() ? box.left - button.left : box.right - button.right}px 0`;
    };
    const measure = (): void => {
      if (panel === null || open) return;
      // Measured as it is with no room held, so words that fit are not cut by the room for a button they have no use for.
      unplace();
      // A button with focus is left where it is: taking it away would lose the person's place.
      element.hidden = !isCut(panel) && !element.contains(element.ownerDocument.activeElement);
      if (inline && isCut(panel)) place();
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
        // The button's own width is the room made for it, and may change as a font arrives.
        sizes.observe(context.control());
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
        inline = truth(reads['inline']);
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
        if (open) unplace();
        measure();
      },
      detach() {
        element.removeEventListener('click', press);
        unplace();
        element.hidden = false;
        watch(null);
      },
    };
  },
};
