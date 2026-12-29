import { partAt, tabbable, type Behaviour } from './behaviour.ts';

/** What parts one entry from the next when several are pasted at once: a comma, a semicolon or a new line. */
const BETWEEN = /[,;\n\r\t]+/;

const entriesIn = (words: string): string[] => words.split(BETWEEN).map(one => one.trim()).filter(one => one !== '');

/**
 * `tag-entry`: a field that gathers several short entries. Enter or a comma takes what is typed, and a paste of several takes each:
 * `add` is raised with the entries as a list, and the field is emptied. Enter in an empty field is left alone, so it sends the form.
 * Backspace in an empty field goes to the last thing to press in the part `before` points at, the last entry, and takes nothing away
 * by itself. Keys pressed while a person is still composing a letter are the keyboard's own.
 */
export const behaviour: Behaviour = {
  name: 'tag-entry',
  attach(context) {
    const { element } = context;
    let before: unknown;
    const input = (): HTMLInputElement | undefined => {
      const control = context.control();
      return control instanceof HTMLInputElement ? control : undefined;
    };
    const take = (field: HTMLInputElement, words: string): void => {
      const entries = entriesIn(words);
      field.value = '';
      // As if the person had emptied it, so what follows the words of the field is told.
      field.dispatchEvent(new Event('input', { bubbles: true }));
      if (entries.length > 0) context.raise('add', { entries });
    };
    const onKey = (event: KeyboardEvent): void => {
      const field = input();
      if (field === undefined || event.target !== field || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === ',' || (event.key === 'Enter' && field.value.trim() !== '')) {
        event.preventDefault();
        take(field, field.value);
      } else if (event.key === 'Backspace' && field.value === '' && !event.repeat) {
        const part = partAt(element, before);
        const last = part === null ? undefined : tabbable(part).at(-1);
        if (last === undefined) return;
        event.preventDefault();
        last.focus();
      }
    };
    const onPaste = (event: ClipboardEvent): void => {
      const field = input();
      const words = event.clipboardData?.getData('text/plain') ?? '';
      if (field === undefined || event.target !== field || !BETWEEN.test(words.trim())) return;
      event.preventDefault();
      take(field, `${field.value.slice(0, field.selectionStart ?? undefined)}${words}${field.value.slice(field.selectionEnd ?? field.value.length)}`);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('paste', onPaste);
    return {
      update(reads) {
        before = reads['before'];
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('paste', onPaste);
      },
    };
  },
};
