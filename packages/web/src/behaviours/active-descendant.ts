import { nextId } from '../blocks/ids.ts';
import { focusedIn } from '../blocks/root.ts';
import { listedIn, partAt, setAttr, truth, watchGroups, type Behaviour, type Item } from './behaviour.ts';

/** A control that holds typed words. */
type Typed = HTMLInputElement | HTMLTextAreaElement;

const typedIn = (control: HTMLElement | undefined): Typed | null => (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control : null);

/** The words of a choice, as a person reads them. They are what taking it puts in the field. */
const wordsOf = (item: Item): string => (item.control.textContent ?? '').trim();

/**
 * `active-descendant`: the atom is the list of choices of a field you type in, as the combobox pattern with a list popup says.
 * The field's control keeps focus the whole time. It owns, on that control, `role="combobox"`, `aria-autocomplete="list"`,
 * `aria-controls` (the atom), `aria-expanded` and `aria-activedescendant`; on the atom, `role="listbox"` and `hidden`; and on
 * each item's control, `role="option"`, an `id` when it has none, and `aria-selected` on the active one only.
 *
 * Down and Up open the list and move the active choice; from the field the first press goes to the first or the last, and
 * after that the list wraps round. Home and End go back to the words in the field (the caret moves there, as in any field).
 * Enter takes the active choice, and only then, so Enter with nothing active still sends the form. Escape closes the list, and
 * a second Escape clears the field. Tab, and focus leaving for anything outside the list, close it and keep what was typed.
 * Typing, or a press on an empty field, asks to open it. A press on a choice takes it, and never takes focus from the field.
 *
 * With `stays` the list is a standing part of the window, as in a command menu: the first choice shown is ready while the
 * field has focus, so Enter takes it at once, and Escape inside a dialog is left to the dialog, which closes at once.
 *
 * With `autoselect`, the combobox pattern's automatic selection: while the person types, the first choice shown is the active
 * one, so Enter takes it at once. The arrow keys, Home, End and Escape end that until they type again (#375).
 *
 * Taking a choice puts its words in the field and raises the field's own `change`, as a person finishing typing does. It
 * also raises `take` with the choice's `value`, or its words when it has none, and its `words`. Asking to
 * open or close raises `open`; the composition sets `open`. The list is shown only while `open` and some choice is shown.
 * The field is found again at each update and at each key, so a list drawn before it was on the page finds it once it is (#199).
 */
export const behaviour: Behaviour = {
  name: 'active-descendant',
  attach(context) {
    const { element } = context;
    let fieldId: unknown;
    let field: Typed | null = null;
    let open = false;
    let stays = false;
    let autoselect = false;
    /** The person is typing, and has not moved the active choice or put the list away since. */
    let typing = false;
    let active: HTMLElement | null = null;

    const shownItems = (): Item[] => listedIn(context).filter(item => !item.element.hidden);
    const shown = (): boolean => !element.hidden;

    const mark = (): void => {
      for (const item of listedIn(context)) setAttr(item.control, 'aria-selected', String(item.control === active));
      if (field !== null) setAttr(field, 'aria-activedescendant', active?.id || undefined);
    };
    const activate = (item: Item | undefined): void => {
      active = item?.control ?? null;
      mark();
      active?.scrollIntoView?.({ block: 'nearest' });
    };
    /**
     * Makes the first choice shown the active one, when the field has focus and either the list stays with none active, or the
     * person is typing words and `autoselect` is on. Then it follows the first one, as choices given later may go above it.
     */
    const ready = (): void => {
      const first = autoselect && typing && shown();
      if ((!stays && !first) || field === null || focusedIn(field) !== field) return;
      const list = shownItems();
      if (first ? active !== (list[0]?.control ?? null) : !list.some(item => item.control === active)) activate(list[0]);
    };
    const ask = (wanted: boolean): void => void context.raise('open', { open: wanted });
    const settle = (words: string): void => {
      if (field === null) return;
      field.value = words;
      // The field hears this as it hears a person finishing typing, and raises its own `change`.
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const take = (item: Item): void => {
      typing = false;
      activate(undefined);
      ask(false);
      const words = wordsOf(item);
      settle(words);
      context.raise('take', { value: item.element.getAttribute('value') ?? words, words });
    };

    const onKey = (pressed: Event): void => {
      const event = pressed as KeyboardEvent;
      if (field === null) return;
      const list = shownItems();
      const at = list.findIndex(item => item.control === active);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Tab'].includes(event.key)) typing = false;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const down = event.key === 'ArrowDown';
        if (!shown()) ask(true);
        if (list.length === 0) return;
        if (at < 0 || !shown()) activate(down ? list[0] : list[list.length - 1]);
        else activate(list[(at + (down ? 1 : -1) + list.length) % list.length]);
      } else if (event.key === 'Home' || event.key === 'End') {
        // The caret moves in the field, as in any field, and no choice is active.
        if (!stays) activate(undefined);
      } else if (event.key === 'Enter') {
        const item = list[at] ?? (stays ? list[0] : undefined);
        if (shown() && item !== undefined) {
          event.preventDefault();
          take(item);
        }
      } else if (event.key === 'Escape') {
        // A list that stays is part of the window round it, so Escape there is the window's.
        const around = stays ? field.closest('dialog[open]') : null;
        if (around !== null) {
          // A search field spends Escape on clearing itself, so the dialog is asked to close as the browser would ask it.
          if (field.type === 'search' && field.value !== '') {
            event.preventDefault();
            if (around.dispatchEvent(new Event('cancel', { cancelable: true }))) (around as HTMLDialogElement).close();
          }
          return;
        }
        if (shown() && !stays) {
          event.preventDefault();
          activate(undefined);
          ask(false);
        } else if (field.value !== '') {
          event.preventDefault();
          ask(false);
          settle('');
        }
      } else if (event.key === 'Tab') {
        activate(undefined);
        ask(false);
      }
    };
    const onInput = (): void => {
      // With the field emptied there are no words for a choice to match.
      typing = field?.value !== '';
      activate(undefined);
      ask(true);
      // Once the list has been narrowed to what was typed.
      if (stays || autoselect) setTimeout(ready);
    };
    const onClick = (): void => {
      if (field?.value === '' && !shown()) ask(true);
    };
    const onLeave = (event: Event): void => {
      const to = (event as FocusEvent).relatedTarget;
      if (to instanceof Node && element.contains(to)) return;
      typing = false;
      activate(undefined);
      // Asked even when the list is not shown, so words shown in its place, such as "nothing found", are put away too (#375).
      ask(false);
    };
    // A press on a choice must not take focus from the field.
    const onDown = (event: Event): void => {
      if (event.target !== element) event.preventDefault();
    };
    const onPress = (event: Event): void => {
      const item = listedIn(context).find(one => event.target instanceof Node && one.element.contains(event.target));
      if (item !== undefined && !item.element.hidden) take(item);
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('mousedown', onDown);
    element.addEventListener('click', onPress);

    const follow = (): void => {
      const part = partAt(element, fieldId);
      const now = typedIn(part === null ? undefined : context.controlOf(part));
      if (now === field) return;
      if (field !== null) {
        field.removeEventListener('keydown', onKey);
        field.removeEventListener('input', onInput);
        field.removeEventListener('click', onClick);
        field.removeEventListener('focusout', onLeave);
        field.removeEventListener('focus', ready);
      }
      field = now;
      if (field === null) return;
      field.addEventListener('keydown', onKey);
      field.addEventListener('input', onInput);
      field.addEventListener('click', onClick);
      field.addEventListener('focusout', onLeave);
      field.addEventListener('focus', ready);
    };

    const dress = (): void => {
      follow();
      const control = context.control();
      setAttr(control, 'role', 'listbox');
      for (const item of listedIn(context)) {
        setAttr(item.control, 'role', 'option');
        if (item.control.id === '') item.control.id = nextId('ir-choice');
      }
      const visible = open && shownItems().length > 0;
      if (element.hidden === visible) element.hidden = !visible;
      if (!visible || (active !== null && !shownItems().some(item => item.control === active))) active = null;
      if (field !== null) {
        setAttr(field, 'role', 'combobox');
        setAttr(field, 'aria-autocomplete', 'list');
        setAttr(field, 'aria-controls', element.id || undefined);
        setAttr(field, 'aria-expanded', String(visible));
        // The browser's own history of what was typed would sit on top of the list.
        setAttr(field, 'autocomplete', 'off');
      }
      mark();
      ready();
    };
    const unwatch = watchGroups(element, dress);

    return {
      update(reads) {
        fieldId = reads['field'];
        open = truth(reads['open']);
        stays = truth(reads['stays']);
        autoselect = truth(reads['autoselect']);
        dress();
        // A list drawn before it was on the page could not find its field then, so it looks again once it is.
        if (field === null) queueMicrotask(dress);
      },
      detach() {
        unwatch();
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('mousedown', onDown);
        element.removeEventListener('click', onPress);
        if (field !== null) {
          field.removeEventListener('keydown', onKey);
          field.removeEventListener('input', onInput);
          field.removeEventListener('click', onClick);
          field.removeEventListener('focusout', onLeave);
          field.removeEventListener('focus', ready);
          for (const name of ['role', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant']) setAttr(field, name, undefined);
        }
        field = null;
      },
    };
  },
};
