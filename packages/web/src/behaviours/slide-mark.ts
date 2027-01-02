import { setAttr, text, type Behaviour } from './behaviour.ts';

/** How an item says it is the chosen one, the surest first. */
const CHOSEN = ['[aria-current]:not([aria-current="false"])', '[aria-selected="true"]', '[aria-checked="true"]', '[aria-pressed="true"]', '[aria-expanded="true"]', 'input:checked'];
/** With `marks` at `open`, only what is open is marked, such as the button of an open menu beside the link of the current page. */
const OPEN = ['[aria-expanded="true"]'];

/**
 * `slide-mark`: one plate or line behind the chosen item, which slides to the next one chosen, over any layout, several rows too.
 * It follows what the items already say (current, selected, checked, pressed or open), so it marks nothing by itself: each item
 * keeps its own look, and the mark is never the only sign. It draws no element: `styles.css` draws it on the atom's control.
 */
export const behaviour: Behaviour = {
  name: 'slide-mark',
  attach(context) {
    let look = 'plate';
    let marks = CHOSEN;
    let box: { x: number; y: number; w: number; h: number } | undefined;
    const control = context.control();
    const view = context.element.ownerDocument.defaultView;
    const chosen = (): Element | null => {
      for (const mark of marks) {
        for (const item of context.items()) {
          const found = item.control.matches(mark) ? item.control : item.element.querySelector(mark);
          // A radio's input in a segment is not seen: the mark takes the place of the label round it.
          // One in a panel that floats, or one not shown, such as the current page's link in a closed panel, is not marked.
          if (found !== null && found.closest('[popover]') === control.closest('[popover]') && found.closest('[hidden]') === null) return found.localName === 'input' ? (found.closest('label') ?? found) : found;
        }
      }
      return null;
    };
    const place = (): void => {
      const item = chosen();
      if (item === null) {
        box = undefined;
        setAttr(control, 'data-ir-mark', undefined);
        return;
      }
      const at = item.getBoundingClientRect();
      const from = control.getBoundingClientRect();
      const next = { x: at.left - from.left + control.scrollLeft, y: at.top - from.top + control.scrollTop, w: at.width, h: at.height };
      if (next.w === 0 || (box !== undefined && box.x === next.x && box.y === next.y && box.w === next.w && box.h === next.h)) return;
      const old = box;
      box = next;
      for (const [name, value] of Object.entries(next)) control.style.setProperty(`--ir-mark-${name}`, `${value}px`);
      setAttr(control, 'data-ir-mark', look);
      const duration = context.motion('motion-steady');
      if (old === undefined || duration === 0 || typeof control.animate !== 'function') return;
      control.animate(
        [{ translate: `${old.x}px ${old.y}px`, scale: `${old.w / next.w} ${old.h / next.h}` }, { translate: `${next.x}px ${next.y}px`, scale: '1 1' }],
        { duration, easing: 'ease-out', pseudoElement: '::after' },
      );
    };
    const Watch = view?.MutationObserver;
    const watch = Watch === undefined ? undefined : new Watch(place);
    watch?.observe(context.element, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'aria-checked', 'aria-pressed', 'aria-expanded'] });
    const Size = view?.ResizeObserver;
    const size = Size === undefined ? undefined : new Size(place);
    size?.observe(control);
    control.addEventListener('change', place);
    return {
      update(reads) {
        marks = text(reads['marks']) === 'open' ? OPEN : CHOSEN;
        look = text(reads['look']) === 'line' ? 'line' : 'plate';
        if (box !== undefined) setAttr(control, 'data-ir-mark', look);
        // Once every behaviour on the atom has run, so the chosen item says so.
        queueMicrotask(place);
      },
      itemsChanged: () => queueMicrotask(place),
      detach() {
        watch?.disconnect();
        size?.disconnect();
        control.removeEventListener('change', place);
        setAttr(control, 'data-ir-mark', undefined);
      },
    };
  },
};
