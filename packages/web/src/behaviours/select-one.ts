import { partAt, partsOf, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/**
 * `select-one`: the atom's items as a set of tabs. The atom is the `tablist`, each item's control a `tab`, and each part of
 * `panels` the `tabpanel` of the tab in the same place. The chosen tab is the item whose key is `selected` (the first when
 * none is), and only its panel is shown. A press on a tab raises `choose` with its key and place; the page sets `selected`.
 *
 * When the items change and the chosen one went, the one now in its place is chosen (the one before it at the end of the
 * list), the page is told with `choose`, and a screen reader is told its name. The ARIA is true before the page answers.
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
        selected = text(reads['selected']);
        if (chosen === selected) chosen = undefined;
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
        });
      },
      detach() {
        element.removeEventListener('press', onPress);
      },
    };
  },
};
