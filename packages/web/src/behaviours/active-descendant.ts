import { nextId } from '../blocks/ids.ts';
import { focusedIn } from '../blocks/root.ts';
import { bringIn, choiceWords as wordsOf, flipped, isOff, listed, listedIn, pageOf, partAt, rulesIn, setAttr, truth, watchGroups, type Behaviour, type Item } from './behaviour.ts';

/** A control that holds typed words. */
type Typed = HTMLInputElement | HTMLTextAreaElement;
/** What keeps focus: a field you type in, or a button, as the select-only combobox pattern has it. */
type Held = Typed | HTMLButtonElement;

const heldIn = (control: HTMLElement | undefined): Held | null => (control !== undefined && ['input', 'textarea', 'button'].includes(control.localName) ? (control as Held) : null);
/** The words typed into the field. A button has none. */
const typedWords = (field: Held | null): string => (field === null || field.localName === 'button' ? '' : field.value);

/** How long letters typed on a button add up, as type-ahead keeps them. */
const TYPING = 700;

/** What a choice sends: its `value`, or its words when it has none. */
const valueOf = (item: Item): string => item.element.getAttribute('value') ?? wordsOf(item);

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
 * With `homeend`, Home and End go to the first and last choice while one is active. With `escapekeeps`, Escape never empties
 * the field: where nothing fits what was typed, and so no list is shown, it still raises `open` with false, as Tab does, so a use can
 * put the chosen words back. With `showfirst`, a list that `stays` marks its first choice before the field has focus.
 *
 * The field may be a button (the select-only combobox): it is named by `labelledby`, and a press on those words puts focus on it. Enter or Space takes the active choice,
 * Home and End go to the ends, and typing a letter moves to the choice that starts with it. With `lettertakes` a letter on the closed
 * button takes the match and says it, and the list stays closed.
 *
 * Options no other behaviour lists are listed by this one: shown, and the chosen one, the value of `chosen` or else the one
 * whose words are in the field, is marked, so the list opens at it.
 *
 * With `picked`, the choice with that value is the chosen one from the start and the field is left empty, as a search field
 * over a list is. It raises `named` with the choice's `words` once the choice is there, so a button can say them.
 *
 * With `multiple`, taking a choice ticks or unticks it, the list stays open and the field keeps what was typed; `take` says
 * every chosen value, and `aria-selected` says which are chosen. With `sends` each chosen value also goes with the field's form.
 * With `value` the field starts with that choice's words. With `tabtakes`, Tab takes the active choice on its way out.
 * With `openonfocus`, the list is asked to open when the field takes focus. Page Up and Page Down move by the choices the list
 * shows at once, and the list opens at its chosen one.
 *
 * The field is found again at each update and at each key, so a list drawn before it was on the page finds it once it is (#199).
 */
export const behaviour: Behaviour = {
  name: 'active-descendant',
  attach(context) {
    const { element } = context;
    let fieldId: unknown;
    let field: Held | null = null;
    let homeEnd = false;
    let escapeKeeps = false;
    let showFirst = false;
    let name: string | undefined;
    let given: readonly string[] = [];
    let letters = '';
    let lettersAt = 0;
    let open = false;
    /** What was last asked for. With no fitting choice the list is not shown, though it was asked for and not yet put away. */
    let asked = false;
    let letterTakes = false;
    /** The value of the choice last taken, or the one the page gave. */
    let last = '';
    let stays = false;
    let autoselect = false;
    /** The person is typing, and has not moved the active choice or put the list away since. */
    let typing = false;
    let active: HTMLElement | null = null;
    let multiple = false;
    let tabTakes = false;
    let openOnFocus = false;
    /** With `multiple`, the chosen values: the person's own until the page gives a new list. */
    let picked: readonly string[] = [];
    let page: string | undefined;
    let wasVisible = false;
    /** The choice the field starts with (`value`), and the one already put in it, so it goes in once. */
    let starts = '';
    let started = '';
    /** The value picked from the start, for a field that only searches (`picked`), and the one already named. */
    let pick = '';
    let named = '';
    /** With `multiple`, the name every chosen value is sent under (`sends`), each as a hidden field beside the one typed in. */
    let sends = '';
    let sent: HTMLInputElement[] = [];
    /** The choice the list opens at: a chosen one, when one is shown. */
    const isChosen = (item: Item): boolean => {
      if (multiple) return picked.includes(valueOf(item));
      if (pick !== '') return valueOf(item) === pick;
      if (given.length > 0) return given[0] === valueOf(item);
      const words = typedWords(field);
      return words !== '' && wordsOf(item) === words;
    };
    const chosenIn = (list: readonly Item[]): Item | undefined => list.find(isChosen) ?? list.find(item => item.element.hasAttribute('data-ir-chosen'));
    /** Lists the options no other behaviour lists, so they are drawn as rows and the chosen one is marked. */
    const list = (): void => {
      for (const item of listedIn(context)) {
        if (item.element.localName !== 'ir-option') continue;
        const by = item.element.getAttribute('data-ir-listed-by');
        if (by !== null && by !== 'active-descendant') continue;
        setAttr(item.element, 'data-ir-listed-by', 'active-descendant');
        setAttr(item.element, 'data-ir-chosen', isChosen(item) || (starts !== '' && valueOf(item) === starts) ? '' : undefined);
        if (item.element.hidden) item.element.hidden = false;
      }
    };

    const shownItems = (): Item[] => listedIn(context).filter(item => !item.element.hidden);
    const shown = (): boolean => !element.hidden;

    const send = (): void => {
      const values = sends !== '' && multiple && field !== null ? picked : [];
      if (values.length === 0 && sent.length === 0) return;
      for (const old of sent) old.remove();
      sent = values.map(value => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = sends;
        input.value = value;
        return input;
      });
      field?.after(...sent);
    };
    const mark = (): void => {
      send();
      for (const item of listedIn(context)) {
        // With several choices, selected says which are chosen, and the active one is marked for the eye apart from that.
        const taken = multiple && picked.includes(valueOf(item));
        setAttr(item.control, 'aria-selected', String(multiple ? taken : item.control === active));
        setAttr(item.element, 'data-ir-picked', multiple ? String(taken) : pick !== '' && valueOf(item) === pick ? 'true' : undefined);
        setAttr(item.element, 'data-ir-active', multiple && item.control === active ? '' : undefined);
      }
      if (field !== null) setAttr(field, 'aria-activedescendant', active?.id || undefined);
    };
    const activate = (item: Item | undefined, scroll = true): void => {
      active = item?.control ?? null;
      mark();
      if (scroll) active?.scrollIntoView?.({ block: 'nearest' });
    };
    /**
     * Makes the first choice shown the active one, when the field has focus and either the list stays with none active, or the
     * person is typing words and `autoselect` is on. Then it follows the first one, as choices given later may go above it.
     */
    const ready = (): void => {
      const first = autoselect && typing && shown();
      if ((!stays && !first) || field === null) return;
      const focused = focusedIn(field) === field;
      if (!focused && !(stays && showFirst && shown())) return;
      const choices = shownItems();
      // Without focus the page is not scrolled to the list.
      if (first ? active !== (choices[0]?.control ?? null) : !choices.some(item => item.control === active)) activate((pick !== '' && !typing ? chosenIn(choices) : undefined) ?? choices[0], focused);
    };
    const ask = (wanted: boolean): void => {
      asked = wanted;
      context.raise('open', { open: wanted });
    };
    const settle = (words: string): void => {
      if (field === null || field.localName === 'button') return;
      field.value = words;
      // The field hears this as it hears a person finishing typing, and raises its own `change`.
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const take = (item: Item): void => {
      if (isOff(item)) return;
      typing = false;
      // With several choices a take ticks or unticks one. The list stays open and the typed words stay in the field.
      if (multiple) {
        picked = flipped(picked, valueOf(item));
        mark();
        context.raise('take', { value: valueOf(item), words: wordsOf(item), values: [...picked] });
        return;
      }
      activate(undefined);
      ask(false);
      const words = wordsOf(item);
      last = valueOf(item);
      settle(words);
      context.raise('take', { value: valueOf(item), words, values: [valueOf(item)] });
    };

    const onKey = (pressed: Event): void => {
      const event = pressed as KeyboardEvent;
      if (field === null) return;
      const list = shownItems();
      const at = list.findIndex(item => item.control === active);
      const button = field.localName === 'button';
      if (button && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        const now = Date.now();
        letters = now - lettersAt > TYPING ? event.key : letters + event.key;
        lettersAt = now;
        // With `lettertakes`, a closed list stays closed and the match is taken, as a browser's own select does.
        const takes = letterTakes && !multiple && !shown();
        const again = takes && [...letters].every(one => one === letters[0]);
        if (!shown() && !takes) ask(true);
        const all = takes ? shownItems().filter(item => !isOff(item)) : shownItems();
        const from = (takes ? all.findIndex(item => valueOf(item) === last) : all.findIndex(item => item.control === active)) + (letters.length === 1 || again ? 1 : 0);
        const wanted = (again ? event.key : letters).toLowerCase();
        const found = all.map((_, step) => all[(Math.max(0, from) + step) % all.length]).find(item => item !== undefined && wordsOf(item).toLowerCase().startsWith(wanted));
        if (takes && found !== undefined) {
          if (valueOf(found) === last) return;
          take(found);
          context.announce(wordsOf(found));
        } else if (found !== undefined) activate(found);
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Escape', 'Tab'].includes(event.key)) typing = false;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const down = event.key === 'ArrowDown';
        if (!shown()) ask(true);
        if (list.length === 0) return;
        if (at < 0 || !shown()) activate(chosenIn(list) ?? (down ? list[0] : list[list.length - 1]));
        else activate(list[(at + (down ? 1 : -1) + list.length) % list.length]);
      } else if (event.key === 'PageDown' || event.key === 'PageUp') {
        // Only an open list takes them, so the page still scrolls when there is none.
        if (!shown() || list.length === 0) return;
        event.preventDefault();
        const down = event.key === 'PageDown';
        const from = at < 0 ? (down ? -1 : list.length) : at;
        activate(list[Math.max(0, Math.min(list.length - 1, from + (down ? 1 : -1) * pageOf(element, list[0]?.element)))]);
      } else if (event.key === 'Home' || event.key === 'End') {
        if (shown() && list.length > 0 && (button || (homeEnd && at >= 0))) {
          event.preventDefault();
          activate(event.key === 'Home' ? list[0] : list[list.length - 1]);
        }
        // The caret moves in the field, as in any field, and no choice is active.
        else if (!stays) activate(undefined);
      } else if (event.key === 'Enter' || (button && event.key === ' ')) {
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
          if (field instanceof HTMLInputElement && field.type === 'search' && field.value !== '') {
            event.preventDefault();
            if (around.dispatchEvent(new Event('cancel', { cancelable: true }))) (around as HTMLDialogElement).close();
          }
          return;
        }
        if (shown() && !stays) {
          event.preventDefault();
          activate(undefined);
          ask(false);
        } else if (!escapeKeeps && typedWords(field) !== '') {
          event.preventDefault();
          ask(false);
          settle('');
        } else if (escapeKeeps && asked && !stays) {
          // With no fitting choice there is no list to close. It is still put away, so the use can put the chosen words back, as Tab does.
          event.preventDefault();
          ask(false);
        }
      } else if (event.key === 'Tab') {
        // Focus goes on as it would. When the use asks for it, the active choice is taken on the way.
        const item = list[at];
        if (tabTakes && !multiple && shown() && item !== undefined) take(item);
        activate(undefined);
        ask(false);
      }
    };
    const onInput = (): void => {
      // With the field emptied there are no words for a choice to match.
      typing = typedWords(field) !== '';
      activate(undefined);
      ask(true);
      // Once the list has been narrowed to what was typed.
      if (stays || autoselect) setTimeout(ready);
    };
    const onClick = (): void => {
      if (field !== null && field.localName !== 'button' && field.value === '' && !shown()) ask(true);
    };
    const onFocus = (): void => {
      if (openOnFocus && !shown()) ask(true);
      ready();
    };
    const onLeave = (event: Event): void => {
      const to = (event as FocusEvent).relatedTarget;
      if (to instanceof Node && element.contains(to)) return;
      typing = false;
      activate(undefined);
      // Asked even when the list is not shown, so words shown in its place, such as "nothing found", are put away too (#375).
      ask(false);
      ready();
    };
    // A press on a choice must not take focus from the field.
    const onDown = (event: Event): void => {
      if (event.target !== element) event.preventDefault();
    };
    const onPress = (event: Event): void => {
      const item = listedIn(context).find(one => event.target instanceof Node && one.element.contains(event.target));
      if (item !== undefined && !item.element.hidden) take(item);
    };
    /** The words that name a field that is a button. A press on them puts focus on it, as a press on a select's label does. */
    let caption: HTMLElement | null = null;
    const onCaption = (): void => {
      if (field?.localName === 'button') field.focus();
    };
    const hearCaption = (now: HTMLElement | null): void => {
      if (now === caption) return;
      caption?.removeEventListener('click', onCaption);
      now?.addEventListener('click', onCaption);
      caption = now;
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('mousedown', onDown);
    element.addEventListener('click', onPress);

    const follow = (): void => {
      const part = partAt(element, fieldId);
      const now = heldIn(part === null ? undefined : context.controlOf(part));
      if (now === field) return;
      if (field !== null) {
        field.removeEventListener('keydown', onKey);
        field.removeEventListener('input', onInput);
        field.removeEventListener('click', onClick);
        field.removeEventListener('focusout', onLeave);
        field.removeEventListener('focus', onFocus);
      }
      field = now;
      if (field === null) return;
      field.addEventListener('keydown', onKey);
      field.addEventListener('input', onInput);
      field.addEventListener('click', onClick);
      field.addEventListener('focusout', onLeave);
      field.addEventListener('focus', onFocus);
    };

    const dress = (): void => {
      follow();
      list();
      const control = context.control();
      setAttr(control, 'role', 'listbox');
      setAttr(control, 'aria-multiselectable', multiple ? 'true' : undefined);
      // Words among the choices, such as a group's title, are not options.
      for (const words of element.querySelectorAll('ir-option-group > ir-text > p')) setAttr(words, 'role', 'none');
      for (const rule of rulesIn(context)) setAttr(rule.control, 'role', 'none');
      for (const item of listedIn(context)) {
        setAttr(item.control, 'role', 'option');
        if (item.control.id === '') item.control.id = nextId('ir-choice');
      }
      const visible = open && shownItems().length > 0;
      if (element.hidden === visible) element.hidden = !visible;
      if (!visible || (active !== null && !shownItems().some(item => item.control === active))) active = null;
      if (field !== null) {
        setAttr(field, 'role', 'combobox');
        if (field.localName === 'button') setAttr(field, 'aria-labelledby', name);
        else setAttr(field, 'aria-autocomplete', 'list');
        setAttr(field, 'aria-controls', element.id || undefined);
        setAttr(field, 'aria-expanded', String(visible));
        // The browser's own history of what was typed would sit on top of the list.
        if (field.localName !== 'button') setAttr(field, 'autocomplete', 'off');
      }
      if (!multiple && starts !== '' && starts !== started && field !== null) {
        const first = listedIn(context).find(item => valueOf(item) === starts);
        if (first !== undefined) {
          started = starts;
          if (field.value === '') field.value = wordsOf(first);
        }
      }
      // The words of the pick, once its choice is there, for a button that shows them.
      if (pick !== named) {
        const found = listedIn(context).find(item => valueOf(item) === pick);
        if (found !== undefined) {
          named = pick;
          context.raise('named', { value: pick, words: wordsOf(found) });
        }
      }
      mark();
      ready();
      // As the list opens, it is scrolled to the chosen one.
      if (visible && !wasVisible) {
        queueMicrotask(() => {
          const first = chosenIn(shownItems());
          // A button has no words to move from, so its list opens with a choice active.
          if (field?.localName === 'button' && active === null) activate(first ?? shownItems()[0], false);
          if (first !== undefined) bringIn(element, first.element);
        });
      }
      wasVisible = visible;
    };
    const unwatch = watchGroups(element, dress);

    return {
      update(reads) {
        fieldId = reads['field'];
        const was = open;
        open = truth(reads['open']);
        // The page put the list away itself.
        if (was && !open && shownItems().length > 0) asked = false;
        stays = truth(reads['stays']);
        autoselect = truth(reads['autoselect']);
        multiple = truth(reads['multiple']);
        tabTakes = truth(reads['tabtakes']);
        openOnFocus = truth(reads['openonfocus']);
        starts = typeof reads['value'] === 'string' ? reads['value'] : '';
        pick = typeof reads['picked'] === 'string' ? reads['picked'] : '';
        if (pick === '') named = '';
        sends = typeof reads['sends'] === 'string' ? reads['sends'] : '';
        homeEnd = truth(reads['homeend']);
        escapeKeeps = truth(reads['escapekeeps']);
        showFirst = truth(reads['showfirst']);
        const words = partAt(element, reads['labelledby']);
        name = words?.id;
        hearCaption(words);
        letterTakes = truth(reads['lettertakes']);
        given = listed(reads['chosen']);
        const key = JSON.stringify(listed(reads['chosen']));
        if (key !== page) {
          picked = listed(reads['chosen']);
          last = picked[0] ?? '';
        }
        page = key;
        dress();
        // A list drawn before it was on the page could not find its field then, so it looks again once it is.
        if (field === null) queueMicrotask(dress);
      },
      detach() {
        unwatch();
        hearCaption(null);
        for (const old of sent) old.remove();
        sent = [];
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('mousedown', onDown);
        element.removeEventListener('click', onPress);
        for (const item of listedIn(context)) for (const name of ['data-ir-picked', 'data-ir-active']) setAttr(item.element, name, undefined);
        for (const item of listedIn(context)) if (item.element.getAttribute('data-ir-listed-by') === 'active-descendant') for (const mark of ['data-ir-listed-by', 'data-ir-chosen']) setAttr(item.element, mark, undefined);
        if (field !== null) {
          field.removeEventListener('keydown', onKey);
          field.removeEventListener('input', onInput);
          field.removeEventListener('click', onClick);
          field.removeEventListener('focusout', onLeave);
          field.removeEventListener('focus', onFocus);
          for (const name of ['role', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant']) setAttr(field, name, undefined);
        }
        field = null;
      },
    };
  },
};
