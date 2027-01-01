import { choicesOf, isOff, pageOf, partAt, text, truth, type Behaviour, type Item } from './behaviour.ts';

/** The chosen option of a list of options, which the Tab key goes to (the listbox pattern). */
const isChosen = (item: Item): boolean => item.control.getAttribute('role') === 'option' && item.control.getAttribute('aria-selected') === 'true';

/** A row of a list or a menu, which Page Up and Page Down cross. A button of a toolbar leaves them to the page. */
const isRow = (item: Item): boolean => /^(option|menuitem)/.test(item.control.getAttribute('role') ?? '');

/** Rows that are no control of their own, such as the cards of a list of messages: they are moved between when there is nothing else. */
const ROWS = /^(article|group|listitem)$/;

/**
 * `roving-focus`: the atom's items are one stop for the Tab key. The item whose key is `current` holds the stop (the first
 * when none is); the arrow keys move it, and focus with it, Home and End go to the ends, and the ends wrap unless `wrap` is
 * false. In a list or a menu, Page Up and Page Down move by the rows it shows at once. Focus leaving a list of options puts the stop
 * back on the chosen one. Left and Right turn round in a language read right to left. Each move raises `move` with the key and place.
 *
 * A disabled item is one of the items (the ARIA Authoring Practices, for menus, listboxes, tabs and toolbars), so a person
 * can reach it and hear why it is disabled. The block itself holds back only the keys that would act on it.
 *
 * Where the atom holds no control, its cards or list items that say what they are take the stop. With `eachstop` every item
 * keeps its own Tab stop and the arrows only move between them, passing over disabled ones. With `pageends` Page Up and Page
 * Down go to the first and last item. Moving onto a disabled item raises no `move`, so nothing disabled is chosen by it.
 *
 * With `from`, a field such as a search over a menu, the down arrow in it goes to the first item shown and the up arrow to
 * the last, and a character typed on an item goes back to the field.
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
    let eachStop = false;
    let pageEnds = false;
    /** The field whose up and down arrows go into the items. */
    let field: HTMLElement | undefined;
    const shown = (items: readonly Item[]): Item[] => items.filter(item => item.element.closest('[hidden]') === null);
    const itemsNow = (): Item[] => {
      const choices = choicesOf(context);
      return choices.length > 0 ? choices : context.items().filter(item => ROWS.test(item.control.getAttribute('role') ?? ''));
    };
    /** The stop the behaviour moved itself, until the page's `current` catches up. */
    let moved: string | undefined;
    const holder = (items: readonly Item[]): number => {
      let found = items.findIndex(item => item.key === (moved ?? current));
      if (found < 0) found = items.findIndex(isChosen);
      return found < 0 ? 0 : found;
    };
    const apply = (items: readonly Item[]): void => {
      if (eachStop) return;
      const at = holder(items);
      items.forEach((item, index) => {
        const value = index === at ? 0 : -1;
        if (item.control.tabIndex !== value || !item.control.hasAttribute('tabindex')) item.control.tabIndex = value;
      });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // With a field over them, what its filter hid is not moved to.
      const items = field === undefined ? itemsNow() : shown(itemsNow());
      const from = items.findIndex(item => item.control === event.target);
      if (from < 0) return;
      // A character typed on an item is typed into the field, which takes the focus before the browser types it.
      if (field !== undefined && event.key.length === 1 && event.key !== ' ') return field.focus();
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
      const page = event.key === 'PageDown' || event.key === 'PageUp';
      const paged = page && !pageEnds && isRow(items[from]!);
      if (paged) wanted = Math.max(0, Math.min(last, from + (event.key === 'PageDown' ? 1 : -1) * pageOf(element, items[from]?.element)));
      else if (page && pageEnds) wanted = event.key === 'PageDown' ? last : 0;
      if (wanted === undefined) return;
      event.preventDefault();
      let next = wanted < 0 ? (wrap ? last : 0) : wanted > last ? (wrap ? 0 : last) : wanted;
      if (eachStop) {
        // Each item is still reached with Tab, so the arrows pass over a disabled one.
        const step = wanted === 0 ? 1 : wanted === last && event.key === 'End' ? -1 : wanted < from ? -1 : 1;
        for (let tries = 0; tries < items.length && items[next] !== undefined && isOff(items[next]!); tries += 1) {
          next = wrap ? (next + step + items.length) % items.length : Math.max(0, Math.min(last, next + step));
        }
      }
      const item = items[next];
      if (item === undefined) return;
      moved = item.key;
      apply(items);
      item.control.focus();
      if (!silent && !isOff(item)) context.raise('move', { key: item.key, index: next + 1 });
    };
    element.addEventListener('keydown', onKey);
    const onField = (event: Event): void => {
      const { key, altKey, ctrlKey, metaKey, shiftKey, defaultPrevented } = event as KeyboardEvent;
      if (defaultPrevented || altKey || ctrlKey || metaKey || shiftKey || (key !== 'ArrowDown' && key !== 'ArrowUp')) return;
      const items = shown(itemsNow());
      const item = items[key === 'ArrowDown' ? 0 : items.length - 1];
      if (item === undefined) return;
      event.preventDefault();
      moved = item.key;
      apply(itemsNow());
      item.control.focus();
      if (!silent && !isOff(item)) context.raise('move', { key: item.key, index: items.indexOf(item) + 1 });
    };
    /** The key of the item that last had focus, so focus can follow when that item goes. */
    let focusedKey: string | undefined;
    const onFocus = (event: FocusEvent): void => {
      focusedKey = itemsNow().find(item => item.control === event.target)?.key;
    };
    element.addEventListener('focusin', onFocus);
    /** As focus leaves a list of options, the stop goes back to the chosen one. */
    const onLeave = (event: FocusEvent): void => {
      if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
      const items = itemsNow();
      if (!items.some(isChosen)) return;
      moved = undefined;
      apply(items);
    };
    element.addEventListener('focusout', onLeave);
    return {
      itemsChanged(change) {
        const gone = change.removed.find(one => one.key === (moved ?? current));
        if (gone === undefined) return;
        const items = itemsNow();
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
        eachStop = truth(reads['eachstop']);
        pageEnds = truth(reads['pageends']);
        apply(itemsNow());
        const over = partAt(element, reads['from']);
        const input = over === null ? undefined : context.controlOf(over);
        if (input !== field) {
          field?.removeEventListener('keydown', onField);
          input?.addEventListener('keydown', onField);
          field = input;
        }
      },
      detach() {
        field?.removeEventListener('keydown', onField);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onFocus);
        element.removeEventListener('focusout', onLeave);
      },
    };
  },
};
