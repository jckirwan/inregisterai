import { nextId } from '../blocks/ids.ts';
import { caretPoint } from '../blocks/marks.ts';
import { choiceWords, isOff, listedIn, partAt, setAttr, text, type Behaviour, type Item } from './behaviour.ts';

type Typed = HTMLInputElement | HTMLTextAreaElement;

/** The word at the caret that began with a sign. */
interface Token {
  readonly sign: string;
  readonly query: string;
  readonly start: number;
  readonly end: number;
}

const valueOf = (item: Item): string => item.element.getAttribute('value') ?? choiceWords(item);

/** The word that starts with one of the signs and ends at the caret, when there is one. */
function tokenAt(words: string, caret: number, signs: string): Token | undefined {
  let start = caret;
  while (start > 0 && !/\s/.test(words[start - 1] as string)) start -= 1;
  const sign = words[start];
  if (sign === undefined || start === caret || !signs.includes(sign)) return undefined;
  return { sign, query: words.slice(start + 1, caret), start, end: caret };
}

/**
 * `mentions`: the atom is a list of names for the field `field` points at. Typing one of the `signs` at the start of a word
 * opens the list beside the caret, narrowed by what follows. The first name is ready: Down and Up move, Enter or Tab puts it
 * in, Escape puts the list away. A name put in is the sign, its value and a space, and `mention` says which. Backspace just after
 * a mention, or Delete just before it, takes it away whole. Focus stays in the field, which names the active choice, and each
 * one is read out as it becomes active.
 */
export const behaviour: Behaviour = {
  name: 'mentions',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    const view = doc.defaultView;
    let fieldId: unknown;
    let field: Typed | null = null;
    let signs = '@';
    let token: Token | undefined;
    /** The start of the word Escape put the list away for. */
    let dismissed = -1;
    let active: Item | undefined;
    let said = '';
    let open = false;
    /** The mentions put in here, so one is still known after the page has changed the names. */
    const taken = new Set<string>();

    const shown = (): Item[] => listedIn(context).filter(item => !item.element.hidden);

    const activate = (item: Item | undefined): void => {
      const changed = item?.control !== active?.control;
      active = item;
      for (const one of listedIn(context)) setAttr(one.control, 'aria-selected', String(one.control === item?.control));
      if (field !== null) setAttr(field, 'aria-activedescendant', item?.control.id);
      if (item === undefined) return;
      item.control.scrollIntoView?.({ block: 'nearest' });
      if (changed) context.announce(choiceWords(item));
    };

    const place = (): void => {
      if (!open || field === null || token === undefined || view === null) return;
      const at = caretPoint(field, token.start);
      const { offsetWidth: width, offsetHeight: height } = element;
      const below = at.top + at.height;
      const top = below + height > view.innerHeight && at.top > height ? at.top - height : below;
      const left = Math.max(0, Math.min(at.left, view.innerWidth - width));
      element.style.setProperty('top', `${top}px`, 'important');
      element.style.setProperty('left', `${left}px`, 'important');
    };

    const show = (next: boolean): void => {
      if (next !== open) {
        open = next;
        const change = next ? view?.addEventListener.bind(view) : view?.removeEventListener.bind(view);
        change?.('scroll', place, true);
        change?.('resize', place);
        element.hidden = !next;
        if (next) {
          element.setAttribute('popover', 'manual');
          for (const [name, value] of [['position', 'fixed'], ['margin', '0'], ['right', 'auto'], ['bottom', 'auto']] as const) element.style.setProperty(name, value, 'important');
        }
        if (typeof element.showPopover === 'function' && element.isConnected) {
          try {
            if (next) element.showPopover();
            else element.hidePopover();
          } catch {
            // Already as asked.
          }
        }
      } else if (element.hidden === next) element.hidden = !next;
      if (next) place();
    };

    const close = (): void => {
      token = undefined;
      activate(undefined);
      show(false);
    };

    /** Narrows the names to what follows the sign, and opens or closes the list. */
    const narrow = (): void => {
      if (token === undefined) return close();
      const query = token.query.toLocaleLowerCase();
      for (const item of listedIn(context)) {
        item.element.hidden = !(choiceWords(item).toLocaleLowerCase().includes(query) || valueOf(item).toLocaleLowerCase().includes(query));
      }
      const list = shown();
      show(list.length > 0);
      activate(list.find(item => item.control === active?.control) ?? list[0]);
    };

    const look = (event?: Event): void => {
      if (field === null) return;
      const caret = field.selectionStart;
      const found = caret === null || caret !== field.selectionEnd ? undefined : tokenAt(field.value, caret, signs);
      if (found === undefined) dismissed = -1;
      // Deleting back onto a mention, such as the space after it, does not open the list again: the next Backspace takes it whole.
      else if (!open && (event as InputEvent | undefined)?.inputType?.startsWith('delete') === true && whole(true)?.[0] === found.start) dismissed = found.start;
      token = found === undefined || found.start === dismissed ? undefined : found;
      // Asked once for each new word, so a page can fetch the names that fit.
      const now = token === undefined ? '' : `${token.sign}${token.query}`;
      if (now !== said) {
        said = now;
        context.raise('search', { sign: token?.sign ?? '', query: token?.query ?? '', open: token !== undefined });
      }
      narrow();
    };

    /** Puts `words` in place of a run of the field's own, in a way Ctrl with Z can take back where the browser can. */
    const replace = (start: number, end: number, words: string): void => {
      const box = field as Typed;
      box.setSelectionRange(start, end);
      const typed = typeof doc.execCommand === 'function' && doc.execCommand(words === '' ? 'delete' : 'insertText', false, words);
      if (!typed) {
        box.setRangeText(words, start, end, 'end');
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    const take = (item: Item): void => {
      if (isOff(item) || token === undefined) return;
      const { sign, start, end } = token;
      const value = valueOf(item);
      close();
      said = '';
      if (!/\s/.test(value)) taken.add(`${sign}${value}`);
      replace(start, end, `${sign}${value} `);
      context.raise('mention', { sign, value, words: choiceWords(item) });
    };

    /** The whole mention on one side of the caret, when the key would have taken one of its letters. */
    const whole = (back: boolean): [number, number] | undefined => {
      const box = field as Typed;
      const caret = box.selectionStart;
      if (caret === null || caret !== box.selectionEnd) return undefined;
      const words = box.value;
      const listed = listedIn(context).flatMap(item => [...signs].map(sign => `${sign}${valueOf(item)}`));
      for (const piece of [...listed, ...taken]) {
        const start = back ? caret - piece.length : caret;
        const end = start + piece.length;
        if (start >= 0 && words.slice(start, end) === piece && (start === 0 || /\s/.test(words[start - 1] as string)) && !/[\p{L}\p{N}_]/u.test(words[end] ?? '')) return [start, end];
      }
      return undefined;
    };

    const onKey = (pressed: Event): void => {
      const event = pressed as KeyboardEvent;
      // A field whose marked words are pieces has taken the key already.
      if (field === null || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Backspace' || event.key === 'Delete') {
        const piece = field.readOnly || open ? undefined : whole(event.key === 'Backspace');
        if (piece === undefined) return;
        event.preventDefault();
        replace(...piece, '');
        return;
      }
      if (!open) return;
      const list = shown();
      const at = list.findIndex(item => item.control === active?.control);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') activate(list[(at + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]);
      else if ((event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) && list[at] !== undefined) take(list[at]);
      else if (event.key === 'Escape') {
        dismissed = token?.start ?? -1;
        close();
      } else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const onKeyUp = (event: Event): void => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes((event as KeyboardEvent).key)) look();
    };
    const onLeave = (): void => close();
    // A press on a name must not take focus from the field.
    const onDown = (event: Event): void => event.preventDefault();
    const onPress = (event: Event): void => {
      const item = listedIn(context).find(one => event.target instanceof Node && one.element.contains(event.target));
      if (item !== undefined) take(item);
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('mousedown', onDown);
    element.addEventListener('click', onPress);

    const EVENTS: readonly (readonly [string, (event: Event) => void])[] = [['keydown', onKey], ['keyup', onKeyUp], ['input', look], ['click', look], ['focusout', onLeave]];
    const follow = (): void => {
      const part = partAt(element, fieldId);
      const control = part === null ? undefined : context.controlOf(part);
      const now = control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control : null;
      if (now === field) return;
      for (const [name, heard] of EVENTS) field?.removeEventListener(name, heard);
      field = now;
      for (const [name, heard] of EVENTS) field?.addEventListener(name, heard);
    };

    const dress = (): void => {
      follow();
      const control = context.control();
      setAttr(control, 'role', 'listbox');
      for (const item of listedIn(context)) {
        setAttr(item.control, 'role', 'option');
        if (item.control.id === '') item.control.id = nextId('ir-mention');
      }
      if (field !== null) {
        setAttr(control, 'aria-label', field.labels?.[0]?.textContent?.trim() || undefined);
        setAttr(field, 'aria-autocomplete', 'list');
        setAttr(field, 'aria-controls', element.id || undefined);
      }
      if (token === undefined) element.hidden = true;
      else narrow();
    };

    return {
      update(reads) {
        fieldId = reads['field'];
        signs = text(reads['signs']) || '@';
        dress();
        if (field === null) queueMicrotask(dress);
      },
      detach() {
        close();
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('mousedown', onDown);
        element.removeEventListener('click', onPress);
        for (const [name, heard] of EVENTS) field?.removeEventListener(name, heard);
        if (field !== null) for (const name of ['aria-autocomplete', 'aria-controls', 'aria-activedescendant']) setAttr(field, name, undefined);
        field = null;
      },
    };
  },
};
