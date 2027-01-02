import { partAt, setAttr, text, truth, type Behaviour, type Item } from './behaviour.ts';

const CONTROLS = 'button, a[href], input, select, textarea, [tabindex]';
/** Controls whose own arrows matter: they keep their keys and their own Tab stop. */
const TYPED = 'textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset])';
/** What opens over the page has its own keys. */
const APART = '[popover], dialog, [role=menu], [role=listbox], [role=dialog], [hidden], [inert]';
/** What in a row says whether the row is chosen: its box to tick, or a button that stays pressed. */
const CHOOSER = 'input[type=checkbox], [aria-pressed]';
/** How long typed letters add up, as in `type-ahead`. */
const TYPING = 700;
/** Words and rules among the rows are no rows. */
const NOT_ROWS = /^(p|h[1-6]|hr)$/;

/** The cells of a row: the blocks placed straight in it, or else the one element it draws itself, as a tag does. */
const cellsOf = (row: HTMLElement): Element[] => {
  const blocks = [...row.children].filter(one => one.localName.startsWith('ir-'));
  return blocks.length > 0 ? blocks : [...row.children].slice(0, 1);
};

/**
 * `grid-list`: the atom is a grid of rows, such as a list of files or a set of tags that can be chosen and removed. It is one
 * stop for the Tab key, on a row. Up and Down move between rows, and Home and End go to the first and last. Toward the end goes
 * into the row's controls one by one, and toward the start back to the row. With `orientation` `horizontal`, for rows that
 * stand side by side, the arrows toward the end and start run through every row and its controls in turn. Enter on a row
 * presses its first link or button, and Space ticks its box or presses its pressed button. With `typeahead` letters go to the next
 * row whose words start with them, except in a field, which keeps what is typed.
 *
 * Each item is a `row` and what it holds are its `gridcell`s. A row with a box to tick or a button that stays pressed says
 * whether it is selected, as that control does, so the choice is always seen on the control itself. Each move raises `move`.
 */
export const behaviour: Behaviour = {
  name: 'grid-list',
  attach(context) {
    const { element } = context;
    let orientation = 'vertical';
    let asked = '';
    let typing = false;
    let typed = '';
    let typedAt = 0;
    /** The row, or the control in one, that holds the stop. */
    let current: HTMLElement | undefined;

    const rows = (): Item[] => context.items().filter(item => !NOT_ROWS.test(item.control.localName) && !item.element.hidden);
    const apart = (one: Element, row: Element): boolean => {
      const out = one.closest(APART);
      return out !== null && out !== row && row.contains(out);
    };
    const controlsIn = (row: HTMLElement): HTMLElement[] => [...row.querySelectorAll<HTMLElement>(CONTROLS)].filter(one => !one.matches(TYPED) && !apart(one, row));

    const apply = (): void => {
      const all = rows();
      const stops = all.flatMap(item => [item.element, ...controlsIn(item.element)]);
      if (current === undefined || !stops.includes(current)) current = (all.find(item => item.key === asked) ?? all[0])?.element;
      for (const one of stops) {
        const value = one === current ? 0 : -1;
        if (one.getAttribute('tabindex') !== String(value)) one.setAttribute('tabindex', String(value));
      }
      let choosable = false;
      for (const item of all) {
        setAttr(item.element, 'role', 'row');
        for (const cell of cellsOf(item.element)) setAttr(cell, 'role', 'gridcell');
        const chooser = item.element.querySelector(CHOOSER);
        choosable ||= chooser !== null;
        const chosen = chooser instanceof HTMLInputElement ? chooser.checked : chooser?.getAttribute('aria-pressed') === 'true';
        setAttr(item.element, 'aria-selected', chooser === null ? undefined : String(chosen));
      }
      setAttr(context.control(), 'aria-multiselectable', choosable ? 'true' : undefined);
    };

    const go = (to: HTMLElement | undefined): void => {
      if (to === undefined) return;
      current = to;
      apply();
      to.focus();
      const all = rows();
      const index = all.findIndex(item => item.element.contains(to));
      const item = all[index];
      if (item !== undefined) context.raise('move', { key: item.key, index: index + 1 });
    };

    /** The next row whose words start with what was typed. One letter looks from the next row on, and more from this one. */
    const find = (key: string, all: readonly Item[], at: number): HTMLElement | undefined => {
      const now = Date.now();
      typed = (now - typedAt > TYPING ? key : typed + key).toLowerCase();
      typedAt = now;
      const from = at + (typed.length === 1 ? 1 : 0);
      return [...all.slice(from), ...all.slice(0, from)].find(item => (item.element.textContent ?? '').trim().toLowerCase().startsWith(typed))?.element;
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const all = rows();
      const at = all.findIndex(item => item.element.contains(event.target as Node));
      const row = all[at]?.element;
      if (row === undefined) return;
      const target = event.target as HTMLElement;
      const inside = controlsIn(row);
      const place = inside.indexOf(target);
      // A field being typed in, or something open over the row, keeps its keys.
      if (target !== row && place < 0) return;
      const onward = context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const back = context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const across = orientation === 'horizontal';
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') go(all[at + (event.key === 'ArrowDown' ? 1 : -1)]?.element ?? row);
      else if (event.key === 'Home' || event.key === 'End') go(all[event.key === 'Home' ? 0 : all.length - 1]?.element);
      else if (event.key === onward) {
        const next = inside[place + 1] ?? (across ? all[at + 1]?.element : undefined);
        // Past the last of rows side by side there is nothing here. What they stand in, such as a field of tags, may take the key.
        if (next === undefined && across) return event.preventDefault();
        go(next ?? target);
      }
      else if (event.key === back) {
        const before = across && target === row ? all[at - 1]?.element : undefined;
        go(before !== undefined ? (controlsIn(before).at(-1) ?? before) : (inside[place - 1] ?? row));
      } else if (target === row && event.key === 'Enter') inside.find(one => one.matches('a[href], button:not([aria-pressed])'))?.click();
      else if (target === row && event.key === ' ') row.querySelector<HTMLElement>(CHOOSER)?.click();
      else if (typing && event.key.length === 1 && event.key !== ' ') go(find(event.key, all, at));
      else return;
      event.preventDefault();
      // A group inside with keys of its own does not move as well.
      event.stopImmediatePropagation();
    };
    const onFocus = (event: FocusEvent): void => {
      const target = event.target as HTMLElement;
      if (rows().some(item => item.element === target || controlsIn(item.element).includes(target))) {
        current = target;
        apply();
      }
    };
    const onChoose = (): void => void setTimeout(apply);
    element.addEventListener('keydown', onKey, true);
    element.addEventListener('focusin', onFocus);
    element.addEventListener('change', onChoose);
    element.addEventListener('click', onChoose);
    // Blocks draw after the grid does, and some write their own role or Tab stop as they do.
    const watch = typeof MutationObserver === 'function' ? new MutationObserver(() => apply()) : undefined;
    watch?.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['role', 'tabindex', 'aria-pressed', 'hidden'] });
    return {
      itemsChanged() {
        apply();
      },
      update(reads) {
        orientation = text(reads['orientation']) || 'vertical';
        asked = text(reads['current']);
        typing = truth(reads['typeahead']);
        const control = context.control();
        const by = partAt(element, reads['labelledby'])?.id;
        const label = text(reads['label']);
        setAttr(control, 'role', 'grid');
        setAttr(control, 'aria-labelledby', by);
        setAttr(control, 'aria-label', by === undefined && label !== '' ? label : undefined);
        apply();
      },
      detach() {
        watch?.disconnect();
        element.removeEventListener('keydown', onKey, true);
        element.removeEventListener('focusin', onFocus);
        element.removeEventListener('change', onChoose);
        element.removeEventListener('click', onChoose);
      },
    };
  },
};
