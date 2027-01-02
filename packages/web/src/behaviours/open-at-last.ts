import { moveFocus } from '../quiet-focus.ts';
import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

const POPUPS = ['menu', 'listbox', 'tree', 'grid', 'dialog', 'none'] as const;

/** What can take focus in the part it opens: the items a behaviour there named, else its buttons and links. */
function itemsIn(panel: HTMLElement): HTMLElement[] {
  // Only the items of the list itself, not those of a submenu inside it.
  const LISTS = '[role=menu], [role=listbox]';
  const list = panel.matches(LISTS) ? panel : panel.querySelector<HTMLElement>(LISTS);
  const named = [...panel.querySelectorAll<HTMLElement>('[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option]')].filter(one => one.parentElement?.closest(LISTS) === list);
  const found = named.length > 0 ? named : [...panel.querySelectorAll<HTMLElement>('button, a[href]')];
  return found.filter(one => !one.hasAttribute('disabled') && one.closest('[hidden]') === null);
}

/**
 * `open-at-last`: the button that opens a list, as a menu button is. The Down arrow on it asks to open the list, and the Up arrow
 * asks to open it at its last item: each raises `expand` with `open: true`, which the page answers as it answers a press. When
 * `open` turns true, focus goes to the first item of the part `panel` points at, or to the last after the Up arrow. It keeps
 * `aria-haspopup` on the button's control true, saying what it opens (`popup`, a menu unless said). With `itself`, opening puts
 * focus on the list and not on an item of it, and the arrows, Home and End go to an item from there.
 *
 * In a list of choices that has a chosen one (an option marked `aria-selected`), opening goes to the chosen one, as a select does
 * (#227). With `side` at `end`, the button opens a menu beside it, as a submenu's does: the arrow toward the end (Right, or Left in
 * a language read right to left) opens it at its first item, and Down and Up are left to the list the button sits in. On a disabled
 * button the arrows open nothing.
 */
export const behaviour: Behaviour = {
  name: 'open-at-last',
  attach(context) {
    const { element } = context;
    let open = false;
    let last = false;
    let panelId: unknown;
    let beside = false;
    /** The letter pressed on a button of a list box, which the list opens at. */
    let letter = '';
    const onKey = (event: KeyboardEvent): void => {
      // A disabled button opens nothing, so its arrows are left to the list it sits in.
      if (event.altKey || event.ctrlKey || event.metaKey || context.control().hasAttribute('data-ir-disabled')) return;
      // A letter on the button of a list box opens it at the choice that starts with it, as the select-only combobox does.
      if (!beside && event.key.length === 1 && event.key !== ' ' && !event.defaultPrevented && context.control().getAttribute('aria-haspopup') === 'listbox') {
        event.preventDefault();
        letter = event.key.toLowerCase();
        if (open) focusItem();
        else context.raise('expand', { open: true });
        return;
      }
      const toEnd = context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      if (beside ? event.key !== toEnd : event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      last = event.key === 'ArrowUp';
      if (open) focusItem();
      else context.raise('expand', { open: true });
    };
    const focusItem = (): void => {
      const panel = partAt(element, panelId);
      const items = panel === null ? [] : itemsIn(panel);
      const chosen = items.find(one => one.getAttribute('aria-selected') === 'true');
      const typed = letter === '' ? undefined : items.find(one => (one.textContent ?? '').trim().toLowerCase().startsWith(letter));
      // A list with a chosen option opens at it, by either arrow.
      const item = typed ?? chosen ?? (last ? items[items.length - 1] : items[0]);
      last = false;
      letter = '';
      if (item !== undefined) moveFocus(item);
    };
    // With `itself`, the list takes focus as it opens, except at its last item, and its arrows go to an item from there.
    const focusList = (): void => {
      const panel = partAt(element, panelId);
      if (panel === null) return;
      const list = panel.querySelector<HTMLElement>('[role=menu], [role=listbox]') ?? panel;
      if (!list.hasAttribute('tabindex')) list.tabIndex = -1;
      if (heard !== list) {
        heard?.removeEventListener('keydown', onList);
        list.addEventListener('keydown', onList);
        heard = list;
      }
      moveFocus(list);
    };
    let itself = false;
    let heard: HTMLElement | undefined;
    const onList = (event: KeyboardEvent): void => {
      if (event.target !== heard || event.defaultPrevented) return;
      const items = itemsIn(heard!);
      const item = event.key === 'ArrowDown' || event.key === 'Home' ? items[0] : event.key === 'ArrowUp' || event.key === 'End' ? items[items.length - 1] : undefined;
      if (item === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      moveFocus(item);
    };
    // With onfocus, the list shows as soon as the button has keyboard focus, and focus stays on the button.
    let onfocus = false;
    let byFocus = false;
    const onFocus = (event: FocusEvent): void => {
      const control = context.control();
      if (!onfocus || open || event.target !== control || control.hasAttribute('data-ir-disabled') || !control.matches(':focus-visible')) return;
      // Focus coming back out of the list, as after Escape, does not open it again.
      if (event.relatedTarget instanceof Node && partAt(element, panelId)?.contains(event.relatedTarget) === true) return;
      byFocus = true;
      context.raise('expand', { open: true });
    };
    element.addEventListener('focusin', onFocus);
    element.addEventListener('keydown', onKey);
    return {
      update(reads) {
        const was = open;
        open = truth(reads['open']);
        panelId = reads['panel'];
        beside = text(reads['side']) === 'end';
        onfocus = truth(reads['onfocus']);
        itself = truth(reads['itself']);
        const popup = POPUPS.find(one => one === text(reads['popup'])) ?? 'menu';
        // With none, such as a panel of links, the button claims to open nothing of a kind; disclose still says it is open.
        setAttr(context.control(), 'aria-haspopup', popup === 'none' ? undefined : popup);
        // After every behaviour has run, so the part is shown before focus moves into it.
        if (open && !was && !byFocus && !element.hasAttribute('data-ir-rested')) queueMicrotask(() => (itself && !last ? focusList() : focusItem()));
        if (open) byFocus = false;
        else last = false;
      },
      detach() {
        element.removeEventListener('focusin', onFocus);
        element.removeEventListener('keydown', onKey);
        heard?.removeEventListener('keydown', onList);
      },
    };
  },
};
