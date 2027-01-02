import { markRequired, wireControl } from '../blocks/field.ts';
import { SAYS_ONLY, bringIn, flipped, isOff, listed, partAt, setAttr, text, truth, type Behaviour, type BehaviourContext, type Item } from './behaviour.ts';
import { Line, Required } from './list-needs.ts';

/** The marks the option atom reads to draw itself as a row it can see, and the chosen one with a tick (0053, answer 2). */
const MARKS = ['data-ir-listed-by', 'data-ir-chosen', 'data-ir-picked'] as const;

/** How long letters typed on a closed button add up, as type-ahead keeps them. */
const TYPING = 700;

/** The value an option sends, and the words a person reads on it. */
const valueOf = (item: Item): string => item.element.getAttribute('value') ?? '';
const wordsOf = (item: Item): string => (item.element.getAttribute('label') ?? item.control.textContent ?? '').trim();

/**
 * Everything placed in the list, with a named group seen through: an `option-group` stays a group, as its atom says it is, and
 * what is placed in it counts as placed in the list.
 */
const placedIn = (context: BehaviourContext): Item[] =>
  context.items().flatMap((item): Item[] => {
    if (item.element.localName !== 'ir-option-group') return [item];
    return [...item.element.children].flatMap((one, index): Item[] =>
      one instanceof HTMLElement && one.localName.startsWith('ir-') ? [{ element: one, control: context.controlOf(one), key: `${item.key}.${index + 1}` }] : [],
    );
  });

/**
 * `pick-option`: the atom is a list of options a person picks one from, opened by a button, as a select drawn by the page is
 * (#227). Options may stand in named groups, each an `option-group`; words and dividers among them are not options. It keeps `role="listbox"` and its name (the part `labelledby` points at) on the atom's control; `role="option"`,
 * `aria-selected` and `hidden` on each item's control, with the marks that tell an option atom to draw itself as a row and the
 * chosen one with a tick; and on the button `by` points at, `role="combobox"`, `aria-controls` and the same name, so the button
 * is heard as the field, with the chosen words as its value.
 *
 * The chosen option is the one whose value is `value`. Enter, Space or a press on an option raises `choose` with its value and
 * words, and is the chosen one from then on; the composition closes the list and says it changed. When the page gives a new `value`, that is chosen instead. Moving between options is roving-focus's and typing a
 * letter type-ahead's, on the same atom. When the save a pick asked for did not work, the list shows the page's value again (0093). Whenever the chosen option's words are known or change, as when the language changes, it
 * raises `named` with them, so the button can show them; nothing is chosen for the page by this.
 *
 * With `lettertakes`, a letter on the closed button picks the next option that starts with it, as a browser's own select does, and
 * says it. The list stays closed. Left out, a letter opens the list at the match, which is open-at-last's.
 */
export const behaviour: Behaviour = {
  name: 'pick-option',
  attach(context) {
    const { element } = context;
    /** What is chosen now: none or one value, or with `multiple` any number. */
    let chosenNow: readonly string[] = [];
    /** What the page last gave, and what a person picked since: their pick holds until the page gives a new value (issue 356). */
    let page: string | undefined;
    let multiple = false;
    let tabTakes = false;
    let last: Readonly<Record<string, unknown>> = {};
    let named: string | undefined;
    /** Picks whose save is still out, the newest of them, and the last choice that was not one. */
    let out = 0;
    let newest = 0;
    let good: readonly string[] = [];
    let failed: number | undefined;
    let gone = false;
    let told: readonly HTMLElement[] = [];
    let wired = false;
    /** A required list and a list that is off. Each is made only for a list that asks (0214). */
    let required: Required | undefined;
    let why: Line | undefined;
    let off = false;
    const optionsNow = (): Item[] => placedIn(context).filter(item => !SAYS_ONLY.test(item.control.localName));
    const itemOf = (target: EventTarget | null): Item | undefined => optionsNow().find(item => target instanceof Node && item.element.contains(target));
    /** The words of the chosen options, in the list's order, joined as the page's language joins a list. */
    const each = (): string[] => optionsNow().filter(item => chosenNow.includes(valueOf(item))).map(wordsOf);
    const joined = (): string => {
      const all = each();
      if (all.length < 2) return all[0] ?? '';
      const language = element.closest('[lang]')?.getAttribute('lang') || undefined;
      return new Intl.ListFormat(language, { style: 'narrow', type: 'conjunction' }).format(all);
    };
    const choose = (item: Item): void => {
      if (off || isOff(item)) return;
      if (out === 0) good = chosenNow;
      const value = valueOf(item);
      const mine = (newest += 1);
      const picked = multiple ? flipped(chosenNow, value) : [value];
      chosenNow = picked;
      draw(last);
      const run = context.raise('choose', { value, words: multiple ? joined() : wordsOf(item), list: multiple ? each() : [wordsOf(item)], values: [...picked] });
      if (run === undefined) return;
      out += 1;
      void run.then(done => {
        out -= 1;
        if (done) good = picked;
        else if (mine === newest) failed = mine;
        // The page's value wins. With none, the list shows the last pick that worked (0093).
        if (gone || failed !== newest) return;
        chosenNow = given(last) ?? good;
        draw(last);
      });
    };
    /** What the page says is chosen, or nothing when it says nothing. */
    const given = (reads: Readonly<Record<string, unknown>>): readonly string[] | undefined => {
      if (truth(reads['multiple'])) return Array.isArray(reads['chosen']) ? listed(reads['chosen']) : undefined;
      const value = text(reads['value']);
      return value === '' ? undefined : [value];
    };
    let shows: ResizeObserver | undefined;
    const atChosen = (): void => {
      const first = optionsNow().find(item => chosenNow.includes(valueOf(item)));
      if (!gone && first !== undefined) bringIn(element, first.element, last !== undefined && text(last['chosenat']) === 'top');
    };
    const onKey = (event: KeyboardEvent): void => {
      // Tab takes the option with focus and goes on, when the use asks for it.
      const tab = event.key === 'Tab' && tabTakes && !multiple;
      if (event.defaultPrevented || (event.key !== 'Enter' && event.key !== ' ' && !tab)) return;
      const item = itemOf(event.target);
      if (item === undefined) return;
      if (!tab) event.preventDefault();
      choose(item);
    };
    const onClick = (event: Event): void => {
      const item = itemOf(event.target);
      if (item !== undefined) choose(item);
    };
    /** Letters on the closed button, when they pick (`lettertakes`). Heard on the way in, before what would open the list. */
    let letters = '';
    let lettersAt = 0;
    const onLetter = (event: KeyboardEvent): void => {
      if (multiple || by === null || event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey) return;
      const button = context.controlOf(by);
      if (event.target !== button || button.getAttribute('aria-expanded') === 'true' || button.hasAttribute('data-ir-disabled')) return;
      event.preventDefault();
      const key = event.key.toLowerCase();
      const now = Date.now();
      letters = now - lettersAt > TYPING ? key : letters + key;
      lettersAt = now;
      // The same letter again goes on to the next one that starts with it. Other letters narrow from the one chosen.
      const again = [...letters].every(one => one === key);
      const all = optionsNow().filter(item => !isOff(item));
      const from = all.findIndex(item => chosenNow.includes(valueOf(item)));
      const start = again ? from + 1 : Math.max(0, from);
      const found = all.map((_, step) => all[(start + step) % all.length]!).find(item => wordsOf(item).toLowerCase().startsWith(again ? key : letters));
      if (found === undefined || chosenNow.includes(valueOf(found))) return;
      choose(found);
      context.announce(wordsOf(found));
    };
    let heard: HTMLElement | null = null;
    const hearLetters = (button: HTMLElement | null): void => {
      if (button === heard) return;
      heard?.removeEventListener('keydown', onLetter, true);
      button?.addEventListener('keydown', onLetter, true);
      heard = button;
    };
    let labelled: HTMLElement | null = null;
    let by: HTMLElement | null = null;
    const onLabel = (): void => {
      if (by !== null) context.controlOf(by).focus();
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('click', onClick);
    const draw = (reads: Readonly<Record<string, unknown>>): void => {
      for (const item of placedIn(context)) if (SAYS_ONLY.test(item.control.localName)) setAttr(item.control, 'role', 'none');
      const items = optionsNow();
      for (const one of told) if (!items.some(item => item.element === one)) for (const mark of MARKS) setAttr(one, mark, undefined);
      told = items.map(item => item.element);
      const control = context.control();
      const name = partAt(element, reads['labelledby'])?.id;
      setAttr(control, 'role', 'listbox');
      setAttr(control, 'aria-labelledby', name);
      setAttr(control, 'aria-multiselectable', multiple ? 'true' : undefined);
      // A list whose options stand side by side says so; one under another is what a list box already is.
      setAttr(control, 'aria-orientation', control.localName === 'ir-row' || control.getAttribute('direction') === 'row' ? 'horizontal' : undefined);
      let any = false;
      for (const item of items) {
        const picked = chosenNow.includes(valueOf(item));
        any ||= picked;
        setAttr(item.element, 'data-ir-listed-by', 'pick-option');
        setAttr(item.element, 'data-ir-chosen', picked ? '' : undefined);
        setAttr(item.control, 'role', 'option');
        setAttr(item.control, 'aria-selected', String(picked));
        if (item.element.hidden) item.element.hidden = false;
      }
      const button = partAt(element, reads['by']);
      // A press on the words that name the button puts focus on it, as a press on a select's label does.
      const caption = button === null ? null : partAt(element, reads['labelledby']);
      if (caption !== labelled) {
        labelled?.removeEventListener('click', onLabel);
        caption?.addEventListener('click', onLabel);
        labelled = caption;
      }
      if (button !== null) {
        by = button;
        const field = context.controlOf(button);
        // A button with a name sends what is picked with its form.
        if (button.hasAttribute('name')) setAttr(button, 'value', chosenNow.join(','));
        // With a name on the page, a hint and an error for it are read with the button, and it is marked as not valid.
        const fieldName = text(reads['field']);
        if (fieldName !== '' || wired) wireControl(field, fieldName);
        wired = fieldName !== '';
        setAttr(field, 'role', 'combobox');
        setAttr(field, 'aria-controls', element.id || undefined);
        setAttr(field, 'aria-labelledby', name);
      }
      off = truth(reads['disabled']);
      setAttr(control, 'aria-disabled', off ? 'true' : undefined);
      const after = button ?? element;
      const focused = button === null ? (items.find(item => chosenNow.includes(valueOf(item))) ?? items[0])?.control : context.controlOf(button);
      // Why it is off stands under the list, or under its button.
      if (off) (why ??= new Line()).show(after, button === null ? control : (focused as HTMLElement), text(reads['reason']), false);
      else why?.drop();
      if (truth(reads['required']) && !off && focused !== undefined) {
        const label = partAt(element, reads['labelledby']);
        if (label !== null) markRequired(context.controlOf(label), true);
        (required ??= new Required()).hold({ after, control: focused, value: chosenNow.join(','), words: text(reads['invalid']), field: text(reads['field']) });
      } else required?.drop();
      const words = any ? joined() : '';
      if (words !== named) {
        named = words;
        context.raise('named', { words, list: any ? each() : [] });
      }
    };
    let drawn = false;
    return {
      itemsChanged() {
        named = undefined;
      },
      update(reads) {
        multiple = truth(reads['multiple']);
        tabTakes = truth(reads['tabtakes']);
        const now = given(reads);
        const key = JSON.stringify(now ?? []);
        const moved = key !== page;
        if (moved) chosenNow = now ?? [];
        page = key;
        last = reads;
        draw(reads);
        // A list that stands on the page opens at its chosen option. One behind a button is opened at it by open-at-last.
        if ((moved || !drawn) && reads['by'] === undefined) {
          queueMicrotask(atChosen);
        }
        // Shut in a panel or a folded part it has no place to scroll to yet, so it goes there each time it is shown.
        if (reads['by'] === undefined && shows === undefined && typeof ResizeObserver === 'function') {
          let tall = -1;
          shows = new ResizeObserver(([now]) => {
            const height = now?.contentRect.height ?? 0;
            if (tall === 0 && height > 0) atChosen();
            tall = height;
          });
          shows.observe(element);
        }
        drawn = true;
        hearLetters(truth(reads['lettertakes']) ? partAt(element, reads['by']) : null);
      },
      detach() {
        hearLetters(null);
        labelled?.removeEventListener('click', onLabel);
        gone = true;
        shows?.disconnect();
        required?.drop();
        why?.drop();
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('click', onClick);
        for (const one of told) for (const mark of MARKS) setAttr(one, mark, undefined);
        told = [];
        for (const name of ['aria-multiselectable', 'aria-orientation', 'aria-disabled']) setAttr(context.control(), name, undefined);
      },
    };
  },
};
