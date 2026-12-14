import { holdPictures } from '../blocks/pictures.ts';
import { partAt, partsOf, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/**
 * `select-one`: the atom's items as a set of tabs. The atom is the `tablist`, each item's control a `tab`, and each part of
 * `panels` the `tabpanel` of the tab in the same place. The chosen tab is the item whose key is `selected` (the first when
 * none is), and only its panel is shown. A press on a tab raises `choose` with its key and place; the page sets `selected`.
 *
 * When the items change and the chosen one went, the one now in its place is chosen (the one before it at the end of the
 * list), the page is told with `choose`, and a screen reader is told its name. The ARIA is true before the page answers.
 *
 * A window that resets the tabs it holds each time it opens asks with an `ir-first` event on the tab list (0057): the first tab
 * is chosen, and `choose` says so. A lazy picture in a hidden panel waits until its panel is shown, so it never keeps waiting
 * anything that waits for every picture on the page.
 */
export const behaviour: Behaviour = {
  name: 'select-one',
  attach(context) {
    const { element } = context;
    let selected = '';
    /** A choice the behaviour made itself, until the page's `selected` catches up. */
    let chosen: string | undefined;
    const onPress = (event: Event): void => {
      const items = context.items();
      const index = items.findIndex(item => event.target instanceof Node && item.element.contains(event.target));
      const item = items[index];
      if (item !== undefined) context.raise('choose', { key: item.key, index: index + 1 });
    };
    element.addEventListener('press', onPress);
    /** The reads last given, so a reset can draw the tabs again at once. */
    let last: Readonly<Record<string, unknown>> = {};
    /** Pictures that have been in a shown panel. They have loaded, or are loading, so they are never held again. */
    const shown = new WeakSet<Element>();
    // A picture drawn in a hidden panel later, such as one an image draws again, is held too.
    const watched = new WeakSet<Element>();
    const pictures =
      typeof MutationObserver === 'function'
        ? new MutationObserver(records => {
            for (const panel of new Set(records.map(record => (record.target instanceof Element ? record.target.closest('[role=tabpanel]') : null)))) {
              if (panel instanceof HTMLElement && panel.hidden) holdPictures(panel, true, shown);
            }
          })
        : undefined;
    const onFirst = (): void => {
      const first = context.items()[0];
      if (first === undefined) return;
      chosen = first.key;
      draw(last);
      context.raise('choose', { key: first.key, index: 1 });
    };
    element.addEventListener('ir-first', onFirst);
    const pick = (items: readonly Item[]): number => {
      const wanted = chosen ?? selected;
      const found = items.findIndex(item => item.key === wanted);
      return found < 0 ? 0 : found;
    };
    return {
      itemsChanged(change) {
        const wanted = chosen ?? selected;
        const gone = change.removed.find(one => one.key === wanted);
        if (gone === undefined) return;
        const items = context.items();
        const next = items[Math.min(gone.index, items.length - 1)];
        if (next === undefined) return;
        chosen = next.key;
        context.raise('choose', { key: next.key, index: items.indexOf(next) + 1 });
        const name = next.control.textContent?.trim() ?? '';
        if (name !== '') context.announce(name);
      },
      update(reads) {
        last = reads;
        selected = text(reads['selected']);
        if (chosen === selected) chosen = undefined;
        draw(reads);
      },
      detach() {
        element.removeEventListener('press', onPress);
        element.removeEventListener('ir-first', onFirst);
        pictures?.disconnect();
      },
    };
    /** Keeps the roles, the chosen mark, the ties and the shown panel true. */
    function draw(reads: Readonly<Record<string, unknown>>): void {
      const items = context.items();
      const panels = partsOf(reads['panels']);
      const at = pick(items);
      setAttr(element, 'role', 'tablist');
      setAttr(element, 'aria-labelledby', partAt(element, reads['labelledby'])?.id);
      items.forEach((item, index) => {
        const { control } = item;
        const panel = panels[index];
        setAttr(control, 'role', 'tab');
        setAttr(control, 'aria-selected', String(index === at));
        // A tab's id is its panel's with "-tab" after it: made from the panel's address, never typed (0053).
        if (panel !== undefined && panel.id !== '') {
          setAttr(control, 'id', `${panel.id}-tab`);
          setAttr(control, 'aria-controls', panel.id);
        }
      });
      panels.forEach((panel, index) => {
        const tab = items[index]?.control;
        setAttr(panel, 'role', 'tabpanel');
        setAttr(panel, 'tabindex', '0');
        setAttr(panel, 'aria-labelledby', tab?.id === '' ? undefined : tab?.id);
        panel.hidden = index !== at;
        holdPictures(panel, index !== at, shown);
        if (!watched.has(panel)) {
          watched.add(panel);
          pictures?.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
        }
      });
    }
  },
};
