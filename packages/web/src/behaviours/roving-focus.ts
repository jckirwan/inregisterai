import { choicesOf, pageOf, text, type Behaviour, type Item } from './behaviour.ts';

/** The chosen option of a list of options, which the Tab key goes to (the listbox pattern). */
const isChosen = (item: Item): boolean => item.control.getAttribute('role') === 'option' && item.control.getAttribute('aria-selected') === 'true';

/** A row of a list or a menu, which Page Up and Page Down cross. A button of a toolbar leaves them to the page. */
const isRow = (item: Item): boolean => /^(option|menuitem)/.test(item.control.getAttribute('role') ?? '');

/**
 * `roving-focus`: the atom's items are one stop for the Tab key. The item whose key is `current` holds the stop (the first
 * when none is); the arrow keys move it, and focus with it, Home and End go to the ends, and the ends wrap unless `wrap` is
 * false. In a list or a menu, Page Up and Page Down move by the rows it shows at once. Focus leaving a list of options puts the stop
 * back on the chosen one. Left and Right turn round in a language read right to left. Each move raises `move` with the key and place.
 *
 * A disabled item is one of the items (the ARIA Authoring Practices, for menus, listboxes, tabs and toolbars), so a person
 * can reach it and hear why it is disabled. The block itself holds back only the keys that would act on it.
 *
 * When the item holding the stop goes from the list, the one now in its place takes it, and focus follows if it was there.
 */
export const behaviour: Behaviour = {
  name: 'roving-focus',
  attach(context) {
    const { element } = context;
    let current = '';
    let orientation = 'horizontal';
    let wrap = true;
    let silent = false;
    /** The stop the behaviour moved itself, until the page's `current` catches up. */
    let moved: string | undefined;
    const holder = (items: readonly Item[]): number => {
      let found = items.findIndex(item => item.key === (moved ?? current));
      if (found < 0) found = items.findIndex(isChosen);
      return found < 0 ? 0 : found;
    };
    const apply = (items: readonly Item[]): void => {
      const at = holder(items);
      items.forEach((item, index) => {
        const value = index === at ? 0 : -1;
        if (item.control.tabIndex !== value || !item.control.hasAttribute('tabindex')) item.control.tabIndex = value;
      });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const items = choicesOf(context);
      const from = items.findIndex(item => item.control === event.target);
      if (from < 0) return;
      const last = items.length - 1;
      const backwards = context.rightToLeft();
      const across = orientation !== 'vertical';
      const down = orientation !== 'horizontal';
      const steps: Readonly<Record<string, number | undefined>> = {
        ArrowRight: across ? from + (backwards ? -1 : 1) : undefined,
        ArrowLeft: across ? from + (backwards ? 1 : -1) : undefined,
        ArrowDown: down ? from + 1 : undefined,
        ArrowUp: down ? from - 1 : undefined,
        Home: 0,
        End: last,
      };
      let wanted = steps[event.key];
      // A page at a time stops at the ends, and never wraps.
      const paged = (event.key === 'PageDown' || event.key === 'PageUp') && isRow(items[from]!);
      if (paged) wanted = Math.max(0, Math.min(last, from + (event.key === 'PageDown' ? 1 : -1) * pageOf(element, items[from]?.element)));
      if (wanted === undefined) return;
      event.preventDefault();
      const next = wanted < 0 ? (wrap ? last : 0) : wanted > last ? (wrap ? 0 : last) : wanted;
      const item = items[next];
      if (item === undefined) return;
      moved = item.key;
      apply(items);
      item.control.focus();
      if (!silent) context.raise('move', { key: item.key, index: next + 1 });
    };
    element.addEventListener('keydown', onKey);
    /** The key of the item that last had focus, so focus can follow when that item goes. */
    let focusedKey: string | undefined;
    const onFocus = (event: FocusEvent): void => {
      focusedKey = choicesOf(context).find(item => item.control === event.target)?.key;
    };
    element.addEventListener('focusin', onFocus);
    /** As focus leaves a list of options, the stop goes back to the chosen one. */
    const onLeave = (event: FocusEvent): void => {
      if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
      const items = choicesOf(context);
      if (!items.some(isChosen)) return;
      moved = undefined;
      apply(items);
    };
    element.addEventListener('focusout', onLeave);
    return {
      itemsChanged(change) {
        const gone = change.removed.find(one => one.key === (moved ?? current));
        if (gone === undefined) return;
        const items = choicesOf(context);
        const next = items[Math.min(gone.index, items.length - 1)];
        if (next === undefined) return;
        const active = element.ownerDocument.activeElement;
        const hadFocus = focusedKey === gone.key && (active === null || active === element.ownerDocument.body || !active.isConnected);
        moved = next.key;
        apply(items);
        if (hadFocus && element.isConnected) next.control.focus();
        context.raise('move', { key: next.key, index: items.indexOf(next) + 1 });
      },
      update(reads) {
        const was = current;
        current = text(reads['current']);
        // The page has answered, or chosen something else: either way its value is the one to follow now.
        if (moved === current || current !== was) moved = undefined;
        // A row that stands its items upright moves with the up and down arrows unless told otherwise (0184).
        orientation = text(reads['orientation']) || (context.element.getAttribute('upright') === 'true' ? 'vertical' : 'horizontal');
        wrap = reads['wrap'] !== false;
        silent = reads['silent'] === true;
        apply(choicesOf(context));
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onFocus);
        element.removeEventListener('focusout', onLeave);
      },
    };
  },
};
