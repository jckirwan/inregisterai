import { nextId } from '../blocks/ids.ts';
import { partAt, tabbable, text, truth, type Behaviour } from './behaviour.ts';

/** What parts one entry from the next when several are pasted at once: a comma, a semicolon or a new line. */
const BETWEEN = ',;';

/** A pattern for the characters that end an entry. A new line and a tab always end one in a paste. */
const parting = (marks: string): RegExp => new RegExp(`[${marks.replace(/[\\\]^-]/g, '\\$&')}\n\r\t]+`);

/**
 * `tag-entry`: a field that gathers several short entries. Enter or a comma takes what is typed, and a paste of several takes each:
 * `add` is raised with the entries as a list, and as `items` with a key of their own each, so a list of items keeps repeats. The
 * field is then emptied. Enter in an empty field is left alone, so it sends the form. With `split` those characters end an entry in
 * place of the comma and the semicolon. With `leaving` what is typed is taken as the person leaves the field. With `closed` nothing
 * typed is taken, so the entries come from elsewhere, such as a list of choices.
 *
 * Backspace in an empty field, or the arrow toward the start with the caret at the start, goes to the last thing to press in the
 * part `before` points at, the last entry, and takes nothing away by itself. The arrows then move among the entries, and past the
 * last one come back to the field. Entries that can be chosen too stand in a `grid-list`, whose arrows then move among them. Keys pressed while a person is still composing a letter are the keyboard's own.
 */
export const behaviour: Behaviour = {
  name: 'tag-entry',
  attach(context) {
    const { element } = context;
    let before: unknown;
    let split = '';
    let leaving = false;
    let closed = false;
    /** The words in the field were typed by the person, and not put there by the page or a picked choice. */
    let typed = false;
    /** A list the field controls is being pressed, which may take focus on its way to picking from it. */
    let picking = false;
    const input = (): HTMLInputElement | undefined => {
      const control = context.control();
      return control instanceof HTMLInputElement ? control : undefined;
    };
    const take = (field: HTMLInputElement, words: string): void => {
      const entries = words.split(parting(split || BETWEEN)).map(one => one.trim()).filter(one => one !== '');
      field.value = '';
      typed = false;
      // As if the person had emptied it, so what follows the words of the field is told.
      field.dispatchEvent(new Event('input', { bubbles: true }));
      if (entries.length > 0) context.raise('add', { entries, items: entries.map(label => ({ key: nextId('ir-entry'), label })) });
    };
    const entries = (): HTMLElement[] => {
      const part = partAt(element, before);
      return part === null ? [] : tabbable(part);
    };
    const toLast = (event: KeyboardEvent): void => {
      // In a grid one row holds the stop, whichever it is, so the last is looked for among its rows.
      const last = [...(partAt(element, before)?.querySelectorAll<HTMLElement>('[role=grid] > [role=row]') ?? [])].at(-1) ?? entries().at(-1);
      if (last === undefined) return;
      event.preventDefault();
      last.focus();
    };
    const onKey = (event: KeyboardEvent): void => {
      const field = input();
      if (field === undefined || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const back = context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const on = context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      if (event.target !== field) {
        // Among the entries the arrows move, and past the last one is the field.
        const list = entries();
        const at = list.indexOf(event.target as HTMLElement);
        if (at < 0 || (event.key !== back && event.key !== on)) return;
        event.preventDefault();
        if (event.key === back) list[Math.max(0, at - 1)]?.focus();
        else (list[at + 1] ?? field).focus();
      } else if (!closed && (event.key === 'Enter' ? field.value.trim() !== '' : event.key.length === 1 && (split === '' ? ',' : split).includes(event.key))) {
        event.preventDefault();
        take(field, field.value);
      } else if (event.key === 'Backspace' && field.value === '' && !event.repeat) toLast(event);
      else if (event.key === back && field.selectionStart === 0 && field.selectionEnd === 0) toLast(event);
    };
    const onPaste = (event: ClipboardEvent): void => {
      const field = input();
      const words = event.clipboardData?.getData('text/plain') ?? '';
      if (closed || field === undefined || event.target !== field || !parting(split || BETWEEN).test(words.trim())) return;
      event.preventDefault();
      take(field, `${field.value.slice(0, field.selectionStart ?? undefined)}${words}${field.value.slice(field.selectionEnd ?? field.value.length)}`);
    };
    const onInput = (event: Event): void => {
      // A person's typing is an input event that says what kind it was. One made by script says nothing.
      if (event.target === input()) typed = typeof (event as InputEvent).inputType === 'string' && (event as InputEvent).inputType !== '';
    };
    const onDown = (event: Event): void => {
      const list = input()?.getAttribute('aria-controls');
      picking = list !== null && list !== undefined && (event.target as Element).closest?.(`[id="${list.replace(/["\\]/g, '\\$&')}"]`) != null;
    };
    const onLeave = (event: FocusEvent): void => {
      const field = input();
      if (!leaving || closed || !typed || picking || field === undefined || event.target !== field || field.value.trim() === '') return;
      take(field, field.value);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('paste', onPaste);
    element.addEventListener('input', onInput);
    element.addEventListener('focusout', onLeave);
    const doc = element.ownerDocument;
    return {
      update(reads) {
        before = reads['before'];
        split = text(reads['split']);
        closed = truth(reads['closed']);
        const next = truth(reads['leaving']);
        // Listened for only where leaving takes the words.
        if (next !== leaving) doc[next ? 'addEventListener' : 'removeEventListener']('pointerdown', onDown, true);
        leaving = next;
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('paste', onPaste);
        element.removeEventListener('input', onInput);
        element.removeEventListener('focusout', onLeave);
        doc.removeEventListener('pointerdown', onDown, true);
      },
    };
  },
};
