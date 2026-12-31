import { focusedIn } from '../blocks/root.ts';
import { partAt, tabbable, type Behaviour, type Item } from './behaviour.ts';

/**
 * `fold-overflow`: the items of a row that wraps stay on one line. Those that would go to a second line are hidden, and `fold` is
 * raised with their keys, so the page can list the same ones in a menu. The part `more` points at, which holds that menu, is shown
 * only while something is folded. It looks again when the row's width or its items change.
 *
 * `rows` keeps two or three lines, and `from` start folds the first items in place of the last (0208).
 *
 * The row wraps by itself, so nothing is worked out from widths: what the browser puts on the first line is what fits. Focus on an
 * item that folds goes to the menu's button. With no layout, as on a server, every item is shown and the menu is not.
 */
export const behaviour: Behaviour = {
  name: 'fold-overflow',
  attach(context) {
    const { element } = context;
    let more: unknown;
    let said = '';
    let width = -1;
    let waiting = false;
    let attached = true;
    let rows = 1;
    let fromStart = false;
    /** The items on the first lines, as many as `rows`, counted from the start of the list given. */
    const fitting = (items: readonly Item[]): number => {
      let line = 1;
      let below = items[0]?.element.offsetTop ?? 0;
      let bottom = below + (items[0]?.element.offsetHeight ?? 0);
      const over = items.findIndex(item => {
        const { offsetTop: top, offsetHeight: height } = item.element;
        // With more than one line, a new one starts below the whole of the last; with one, any lower item has wrapped.
        if (top > (rows === 1 ? below + 1 : bottom - 1)) {
          line += 1;
          below = top;
        }
        bottom = Math.max(bottom, top + height);
        return line > rows;
      });
      return over < 0 ? items.length : over;
    };
    /** The first item kept when the start folds: the fewest are hidden for the rest to fit on the lines. */
    const kept = (items: readonly Item[]): number => {
      let first = 0;
      while (first < items.length - 1 && fitting(items.slice(first)) < items.length - first) {
        items[first]!.element.hidden = true;
        first += 1;
      }
      return first;
    };
    const fold = (): void => {
      waiting = false;
      if (!attached || !element.isConnected) return;
      const items = context.items();
      const part = partAt(element, more);
      const focused = focusedIn(element);
      for (const item of items) item.element.hidden = false;
      // First with the whole width. Only when that is too little does the menu take its room, and the rest is looked at again.
      if (part !== null) part.hidden = true;
      let folded: readonly Item[];
      if (fitting(items) >= items.length) folded = [];
      else {
        if (part !== null) part.hidden = false;
        folded = fromStart ? items.slice(0, kept(items)) : items.slice(fitting(items));
      }
      for (const item of folded) item.element.hidden = true;
      width = element.clientWidth;
      if (part !== null && focused !== null && folded.some(item => item.element.contains(focused))) tabbable(part)[0]?.focus();
      const keys = folded.map(item => item.key);
      const now = JSON.stringify(keys);
      if (now === said) return;
      said = now;
      context.raise('fold', { keys, count: keys.length });
    };
    /** Once the turn that drew the page is over, so no layout is asked for in the middle of it. */
    const soon = (): void => {
      if (waiting) return;
      waiting = true;
      const view = element.ownerDocument.defaultView;
      if (typeof view?.requestAnimationFrame === 'function') view.requestAnimationFrame(fold);
      else fold();
    };
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      if (element.clientWidth !== width) soon();
    });
    watch?.observe(element);
    return {
      itemsChanged: soon,
      update(reads) {
        more = reads['more'];
        const wanted = Number(reads['rows']);
        rows = wanted === 2 || wanted === 3 ? wanted : 1;
        fromStart = reads['from'] === 'start';
        const part = partAt(element, more);
        if (said === '' && part !== null) part.hidden = true;
        soon();
      },
      detach() {
        attached = false;
        watch?.disconnect();
        for (const item of context.items()) item.element.hidden = false;
      },
    };
  },
};
