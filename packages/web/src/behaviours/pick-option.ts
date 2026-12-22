import { partAt, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/** The marks the option atom reads to draw itself as a row it can see, and the chosen one with a tick (0053, answer 2). */
const MARKS = ['data-ir-listed-by', 'data-ir-chosen'] as const;

/** The value an option sends, and the words a person reads on it. */
const valueOf = (item: Item): string => item.element.getAttribute('value') ?? '';
const wordsOf = (item: Item): string => (item.element.getAttribute('label') ?? item.control.textContent ?? '').trim();

/**
 * `pick-option`: the atom is a list of options a person picks one from, opened by a button, as a select drawn by the page is
 * (#227). It keeps `role="listbox"` and its name (the part `labelledby` points at) on the atom's control; `role="option"`,
 * `aria-selected` and `hidden` on each item's control, with the marks that tell an option atom to draw itself as a row and the
 * chosen one with a tick; and on the button `by` points at, `role="combobox"`, `aria-controls` and the same name, so the button
 * is heard as the field, with the chosen words as its value.
 *
 * The chosen option is the one whose value is `value`. Enter, Space or a press on an option raises `choose` with its value and
 * words, and is the chosen one from then on; the composition closes the list and says it changed. When the page gives a new `value`, that is chosen instead. Moving between options is roving-focus's and typing a
 * letter type-ahead's, on the same atom. Whenever the chosen option's words are known or change, as when the language changes, it
 * raises `named` with them, so the button can show them; nothing is chosen for the page by this.
 */
export const behaviour: Behaviour = {
  name: 'pick-option',
  attach(context) {
    const { element } = context;
    let value = '';
    /** What the page last gave, and what a person picked since: their pick holds until the page gives a new value (issue 356). */
    let page: string | undefined;
    let last: Readonly<Record<string, unknown>> = {};
    let named: string | undefined;
    let told: readonly HTMLElement[] = [];
    const itemOf = (target: EventTarget | null): Item | undefined => context.items().find(item => target instanceof Node && item.element.contains(target));
    const choose = (item: Item): void => {
      value = valueOf(item);
      draw(last);
      context.raise('choose', { value, words: wordsOf(item) });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || (event.key !== 'Enter' && event.key !== ' ')) return;
      const item = itemOf(event.target);
      if (item === undefined) return;
      event.preventDefault();
      choose(item);
    };
    const onClick = (event: Event): void => {
      const item = itemOf(event.target);
      if (item !== undefined) choose(item);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('click', onClick);
    const draw = (reads: Readonly<Record<string, unknown>>): void => {
      const items = context.items();
      for (const one of told) if (!items.some(item => item.element === one)) for (const mark of MARKS) setAttr(one, mark, undefined);
      told = items.map(item => item.element);
      const control = context.control();
      const name = partAt(element, reads['labelledby'])?.id;
      setAttr(control, 'role', 'listbox');
      setAttr(control, 'aria-labelledby', name);
      let chosen: Item | undefined;
      for (const item of items) {
        const picked = valueOf(item) === value && value !== '';
        if (picked) chosen = item;
        setAttr(item.element, 'data-ir-listed-by', 'pick-option');
        setAttr(item.element, 'data-ir-chosen', picked ? '' : undefined);
        setAttr(item.control, 'role', 'option');
        setAttr(item.control, 'aria-selected', String(picked));
        if (item.element.hidden) item.element.hidden = false;
      }
      const button = partAt(element, reads['by']);
      if (button !== null) {
        const field = context.controlOf(button);
        setAttr(field, 'role', 'combobox');
        setAttr(field, 'aria-controls', element.id || undefined);
        setAttr(field, 'aria-labelledby', name);
      }
      const words = chosen === undefined ? '' : wordsOf(chosen);
      if (words !== named) {
        named = words;
        context.raise('named', { words });
      }
    };
    return {
      itemsChanged() {
        named = undefined;
      },
      update(reads) {
        const given = text(reads['value']);
        if (given !== page) value = given;
        page = given;
        last = reads;
        draw(reads);
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('click', onClick);
        for (const one of told) for (const mark of MARKS) setAttr(one, mark, undefined);
        told = [];
      },
    };
  },
};
