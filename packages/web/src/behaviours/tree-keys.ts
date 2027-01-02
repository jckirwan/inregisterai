import { nextId } from '../blocks/ids.ts';
import { focusedIn } from '../blocks/root.ts';
import { flipped, listed, partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** What a person can reach in a row. A row with more than one of these is itself the item of the tree. */
const CONTROLS = 'button, a[href], input:not([type=hidden]), select, textarea';

/** One item of the tree: the element that is the tree item, its button, and the other controls in its row. */
interface Entry {
  readonly host: HTMLElement;
  readonly main: HTMLElement;
  readonly extras: readonly HTMLElement[];
  /** The link that names the item and is followed by Enter, beside a button that only folds it. */
  readonly lead?: HTMLElement;
}

/**
 * `tree-keys`: the buttons inside the atom are one tree, and one stop for the Tab key. A button that folds a part, as `disclose`
 * makes one, is a branch: what is in its part is one level down. Up and Down go through what is shown, Home and End to the ends.
 * The arrow toward the end opens a folded branch, and goes into an open one; the arrow toward the start folds an open branch, and
 * from anything else goes to the branch it is in. The two turn round in a language read right to left. A letter goes to the next
 * one that starts with it.
 *
 * A row that holds other controls beside its button, such as a link, a second button or a field, is itself the tree item. Its
 * first button names it, is pressed by Enter and Space, and the other controls are not items: Tab reaches those of the row
 * that holds the stop.
 *
 * A link in the tree is an item as a button is.
 *
 * A row that holds a link and a button that folds, drawn as its icon alone, is named by the link: Enter follows it, Space and
 * the arrows fold, and neither is a Tab stop of its own (0260).
 *
 * With `select`, the tree keeps which items are selected, one or many; with `tick`, which are ticked. An item's value is its
 * button's `value`, or its words. It holds a person's own choice until the page gives a new one. Ticking a branch ticks all
 * that is in it, and a branch with only some ticked says it is mixed. A branch is ticked when all in it that can be ticked are,
 * and ticking passes over a disabled item and what is in it.
 *
 * It keeps the tree's roles true: `tree` on the atom, `treeitem` on each item with its level and its place among its siblings,
 * and `group` on each branch's part. Folding is the branch's own: a key presses it, so the page answers as it answers a press.
 */
export const behaviour: Behaviour = {
  name: 'tree-keys',
  attach(context) {
    const { element } = context;
    /** The item that holds the one stop. */
    let stop: HTMLElement | undefined;
    let entries: Entry[] = [];
    /** Whether a person has moved the stop. Until then it follows what is selected or current, as branches open. */
    let moved = false;
    let select = '';
    let ticks = false;
    let selected: readonly string[] = [];
    let ticked: readonly string[] = [];
    /** What the page last gave for each, so a person's choice holds until it gives a new one. */
    const given: { selected?: string; ticked?: string } = {};

    const partOf = (button: HTMLElement): HTMLElement | null => partAt(element, button.getAttribute('aria-controls'));
    const wordsOf = (entry: Entry): string => ((entry.lead ?? entry.main).textContent ?? '').trim();
    const valueOf = (entry: Entry): string => entry.main.closest('ir-button')?.getAttribute('value') ?? wordsOf(entry);
    const offOf = (entry: Entry): boolean => entry.main.getAttribute('aria-disabled') === 'true';
    /** Each item's branch, and each branch's items, as they stood when last collected. */
    const up = new Map<Entry, Entry>();
    const down = new Map<Entry, Entry[]>();
    const within = (entry: Entry): Entry[] => (down.get(entry) ?? []).flatMap(one => [one, ...within(one)]);
    /** The branches an item is in, the outermost first. */
    const above = (entry: Entry): Entry[] => {
      const branch = up.get(entry);
      return branch === undefined ? [] : [...above(branch), branch];
    };
    /** Whether an item cannot be ticked: it is disabled, or a branch above it is. */
    const barred = (entry: Entry): boolean => offOf(entry) || above(entry).some(offOf);
    /**
     * How every item is ticked, in one walk. An item is ticked when it is named, when a branch above it is, or when all in it
     * that can be ticked is. A disabled one, and what is in it, only when it is named itself.
     */
    const tickStates = (): Map<Entry, 'true' | 'false' | 'mixed'> => {
      const states = new Map<Entry, 'true' | 'false' | 'mixed'>();
      const named = new Set(ticked);
      const walk = (entry: Entry, over: boolean, barredAbove: boolean): boolean => {
        const off = barredAbove || offOf(entry);
        const own = named.has(valueOf(entry)) || (!off && over);
        const inside = down.get(entry) ?? [];
        let some = false;
        for (const one of inside) some = walk(one, !off && own, off) || some;
        const open = off ? [] : inside.filter(one => !offOf(one));
        const all = open.length > 0 && open.every(one => states.get(one) === 'true');
        const state = own || all ? 'true' : some ? 'mixed' : 'false';
        states.set(entry, state);
        return state !== 'false';
      };
      for (const entry of entries) if (!up.has(entry)) walk(entry, false, false);
      return states;
    };

    /** Whether a row holds several items, one under another in a column of it, such as a branch beside its guide line. */
    const holdsMany = (row: HTMLElement, shared: readonly HTMLElement[]): boolean =>
      [...row.querySelectorAll('ir-stack')].some(column => shared.filter(one => column.contains(one)).length > 1);

    /** The items: each button or link, or the row it shares with other controls. */
    const collect = (): Entry[] => {
      const found: Entry[] = [];
      const rows = new Set<HTMLElement>();
      for (const control of element.querySelectorAll<HTMLElement>('button, a[href]')) {
        const row = control.closest<HTMLElement>('ir-row');
        const shared = row !== null && element.contains(row) ? [...row.querySelectorAll<HTMLElement>(CONTROLS)] : [];
        if (row === null || shared.length < 2 || holdsMany(row, shared)) found.push({ host: control, main: control, extras: [] });
        else if (!rows.has(row)) {
          rows.add(row);
          // The row's first button names it, and folds it. With none, its first link does.
          const main = shared.find(one => one.localName === 'button') ?? control;
          const fold = shared.find(one => one.localName === 'button' && one.hasAttribute('aria-expanded') && (one.textContent ?? '').trim() === '');
          const lead = fold === undefined ? undefined : shared.find(one => one.localName === 'a');
          if (fold === undefined || lead === undefined) found.push({ host: row, main, extras: shared.filter(one => one !== main) });
          else found.push({ host: row, main: fold, lead, extras: shared.filter(one => one !== fold && one !== lead) });
        }
      }
      return found;
    };

    const shownNow = (): Entry[] => entries.filter(one => one.host.closest('[hidden]') === null);

    /** Gives every item and part its role, its level and its place, and one item the stop. */
    const apply = (): void => {
      entries = collect();
      const parts = new Map<HTMLElement, Entry>();
      for (const entry of entries) {
        const part = partOf(entry.main);
        if (part !== null && entry.main.hasAttribute('aria-expanded')) parts.set(part, entry);
      }
      for (const part of parts.keys()) setAttr(part, 'role', 'group');
      const holderOf = (entry: Entry): HTMLElement | undefined => {
        for (let at = entry.host.parentElement; at !== null && at !== element; at = at.parentElement) if (parts.has(at)) return at;
        return undefined;
      };
      const siblings = new Map<HTMLElement | undefined, Entry[]>();
      up.clear();
      down.clear();
      for (const entry of entries) {
        const holder = holderOf(entry);
        const branch = holder === undefined ? undefined : parts.get(holder);
        if (branch !== undefined) {
          up.set(entry, branch);
          down.set(branch, [...(down.get(branch) ?? []), entry]);
        }
        const list = siblings.get(holder) ?? [];
        siblings.set(holder, list);
        list.push(entry);
      }
      const levelOf = (holder: HTMLElement | undefined): number => {
        const branch = holder === undefined ? undefined : parts.get(holder);
        return branch === undefined ? 1 : levelOf(holderOf(branch)) + 1;
      };
      for (const [holder, list] of siblings) {
        const level = String(levelOf(holder));
        list.forEach((entry, index) => {
          setAttr(entry.host, 'role', 'treeitem');
          setAttr(entry.host, 'aria-level', level);
          setAttr(entry.host, 'aria-posinset', String(index + 1));
          setAttr(entry.host, 'aria-setsize', String(list.length));
        });
      }
      const shown = shownNow().map(one => one.host);
      if (!moved || stop === undefined || !shown.includes(stop)) {
        // A branch folded over the stop takes it. A tree drawn for the first time starts at the selected item, else the
        // page the person is on.
        const over = moved && stop?.isConnected === true ? shownNow().filter(one => partOf(one.main)?.contains(stop ?? null) === true).at(-1)?.host : undefined;
        stop =
          over ??
          shownNow().find(one => select !== '' && selected.includes(valueOf(one)))?.host ??
          shownNow().find(one => (one.lead ?? one.main).hasAttribute('aria-current'))?.host ??
          shown[0];
      }
      const states = ticks ? tickStates() : undefined;
      for (const entry of entries) {
        const { host, main } = entry;
        setAttr(host, 'tabindex', host === stop ? '0' : '-1');
        setAttr(host, 'aria-selected', select === '' ? undefined : String(selected.includes(valueOf(entry))));
        setAttr(host, 'aria-checked', states?.get(entry));
        if (host === main) continue;
        // The row is the item, so its button names it and is not a stop of its own.
        const named = entry.lead ?? main;
        if (named.id === '') named.id = nextId('ir-treerow');
        setAttr(host, 'aria-labelledby', named.id);
        if (entry.lead !== undefined) setAttr(entry.lead, 'tabindex', '-1');
        setAttr(host, 'aria-expanded', main.getAttribute('aria-expanded') ?? undefined);
        setAttr(main, 'tabindex', '-1');
        for (const extra of entry.extras) setAttr(extra, 'tabindex', host === stop ? '0' : '-1');
      }
      setAttr(element, 'aria-multiselectable', select === 'many' ? 'true' : undefined);
    };

    const go = (to: Entry | undefined): void => {
      if (to === undefined) return;
      stop = to.host;
      moved = true;
      apply();
      to.host.focus();
    };

    const choose = (entry: Entry): void => {
      if (select === '' || offOf(entry)) return;
      const value = valueOf(entry);
      selected = select === 'many' ? flipped(selected, value) : [value];
      apply();
      context.raise('select', { value, values: [...selected] });
    };

    const tick = (entry: Entry): void => {
      if (barred(entry)) return;
      const states = tickStates();
      const on = states.get(entry) !== 'true';
      // Each ticked item stands in the list by itself, so one below a ticked branch can be taken out of it.
      const now = new Set(ticked);
      for (const one of entries) if (states.get(one) === 'true') now.add(valueOf(one));
      for (const one of [entry, ...within(entry)]) {
        if (barred(one)) continue;
        if (on) now.add(valueOf(one));
        else now.delete(valueOf(one));
      }
      // A branch is ticked when all that is in it is, the nearest first.
      for (const branch of above(entry).reverse()) {
        if (barred(branch)) continue;
        if (within(branch).every(one => barred(one) || now.has(valueOf(one)))) now.add(valueOf(branch));
        else now.delete(valueOf(branch));
      }
      ticked = [...now];
      apply();
      context.raise('tick', { value: valueOf(entry), values: [...ticked] });
    };

    const entryAt = (target: EventTarget | null): Entry | undefined => entries.find(one => one.host === target);
    /** Space ticks, or selects one of several, in place of pressing the button. */
    const takesSpace = (): boolean => ticks || select === 'many';

    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const shown = shownNow();
      const at = shown.findIndex(one => one.host === event.target);
      const entry = shown[at];
      if (entry === undefined) return;
      const { host, main } = entry;
      const open = main.getAttribute('aria-expanded');
      const [into, out] = context.rightToLeft() ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
      let to: Entry | undefined;
      if (event.key === 'ArrowDown') to = shown[at + 1];
      else if (event.key === 'ArrowUp') to = shown[at - 1];
      else if (event.key === 'Home') to = shown[0];
      else if (event.key === 'End') to = shown.at(-1);
      else if (event.key === into) {
        if (open === 'false') main.click();
        else if (open === 'true') to = shown.find(one => partOf(main)?.contains(one.host) === true);
      } else if (event.key === out) {
        if (open === 'true') main.click();
        else to = shown.slice(0, at).filter(one => partOf(one.main)?.contains(host) === true).at(-1);
      } else if (event.key === ' ' && takesSpace()) {
        if (ticks) tick(entry);
        else choose(entry);
      } else if (((event.key === 'Enter' || event.key === ' ') && host !== main) || (event.key === ' ' && main.localName === 'a')) {
        // A link is not pressed by Space by itself.
        (event.key === 'Enter' ? (entry.lead ?? main) : main).click();
      } else if (event.key.length === 1 && event.key !== ' ') {
        const letter = event.key.toLocaleLowerCase();
        to = [...shown.slice(at + 1), ...shown.slice(0, at)].find(one => wordsOf(one).toLocaleLowerCase().startsWith(letter));
        if (to === undefined) return;
      } else return;
      event.preventDefault();
      go(to);
    };
    /** Some browsers press a button as Space comes up, so that press is stopped too. */
    const onKeyUp = (event: KeyboardEvent): void => {
      if (event.key === ' ' && takesSpace() && entryAt(event.target) !== undefined) event.preventDefault();
    };
    /** Whether a press landed on the box drawn before an item's words, which is the brand's tick size and at least 24px. */
    const onBox = (event: MouseEvent, entry: Entry): boolean => {
      if (event.detail === 0 || typeof getComputedStyle !== 'function') return false;
      const style = getComputedStyle(entry.host);
      const box = entry.host.getBoundingClientRect();
      const from = context.rightToLeft() ? box.right - event.clientX : event.clientX - box.left;
      return box.width > 0 && from <= (Number.parseFloat(style.paddingInlineStart) || 0) + 24;
    };
    /** Heard on the way down, so a press on the box ticks without also folding or picking. */
    const onPress = (event: MouseEvent): void => {
      if (select === '' && !ticks) return;
      const target = event.target as Node;
      const entry = entries.find(one => one.host.contains(target) && one.lead?.contains(target) !== true && !one.extras.some(extra => extra.contains(target)));
      if (entry === undefined) return;
      const branch = entry.main.hasAttribute('aria-expanded');
      if (ticks && onBox(event, entry)) {
        event.preventDefault();
        event.stopPropagation();
        tick(entry);
        return;
      }
      // A press on the row beside its button presses the button. What that press does comes back through here.
      if (entry.host !== entry.main && !entry.main.contains(target)) return entry.main.click();
      // A leaf does nothing else, so a press anywhere on it ticks it.
      if (ticks && !branch) tick(entry);
      // Among several, a press on a branch folds it, and Space or a press on its box chooses.
      else if (select === 'one' || (select === 'many' && !branch && !ticks)) choose(entry);
    };
    /** A press moves the stop to what was pressed, so Tab comes back there. */
    const onFocus = (): void => {
      const at = focusedIn(element);
      if (!(at instanceof HTMLElement)) return;
      const entry = entries.find(one => one.host === at || one.main === at || one.lead === at || one.extras.includes(at));
      if (entry === undefined) return;
      moved = true;
      if (entry.host !== stop) {
        stop = entry.host;
        apply();
      }
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('keyup', onKeyUp);
    element.addEventListener('click', onPress, true);
    element.addEventListener('focusin', onFocus);
    // What is inside is another card's, so its folding and its lists are followed here. Only what others write is watched.
    const watch = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(apply);
    watch?.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-expanded', 'aria-controls'] });

    /** What the page gives, when it is new since it was last given. */
    const take = (name: 'selected' | 'ticked', value: unknown, now: readonly string[]): readonly string[] => {
      const key = JSON.stringify(listed(value));
      if (given[name] === key) return now;
      given[name] = key;
      return listed(value);
    };

    return {
      update(reads) {
        select = text(reads['select']);
        ticks = truth(reads['tick']);
        selected = take('selected', reads['selected'], selected);
        ticked = take('ticked', reads['ticked'], ticked);
        setAttr(element, 'role', 'tree');
        setAttr(element, 'aria-labelledby', partAt(element, reads['by'])?.id);
        apply();
      },
      detach() {
        watch?.disconnect();
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('keyup', onKeyUp);
        element.removeEventListener('click', onPress, true);
        element.removeEventListener('focusin', onFocus);
      },
    };
  },
};
