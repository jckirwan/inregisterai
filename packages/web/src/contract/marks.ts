/**
 * The words the layer puts on fields that do not fit their constraints (0125). They are the input's own custom validity, so
 * the browser shows them, reads them out and moves focus as it does for its own rules. They come off as soon as anything in
 * the same box changes, since one rule may look at two fields, and when the visitor who was typing leaves.
 */
import { formOf } from './controls.ts';

type Markable = Pick<HTMLInputElement, 'setCustomValidity'>;

/** A `field-error`, as far as the layer knows one. */
type Note = Element & { refuse(words?: string, quiet?: boolean): void };

const marked = new WeakMap<Element, () => void>();
/** The inputs whose words stand in a `field-error` on the page, so no bubble says them a second time. */
const inNote = new WeakSet<Markable>();

/** The `field-error` written for an input: the one whose `for` is the input's id, in the tree the input is in. */
function noteFor(input: HTMLInputElement): Note | undefined {
  if (!input.id) return undefined;
  const tree = input.getRootNode() as ParentNode;
  return [...tree.querySelectorAll('ir-field-error')].find((note): note is Note => note.getAttribute('for') === input.id && typeof (note as Partial<Note>).refuse === 'function');
}

/**
 * Tells the person of an input that does not fit: the browser's bubble, or, where its words are already shown in a
 * `field-error`, only the focus, which reads them.
 */
export function report(input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): void {
  if (inNote.has(input)) input.focus();
  else input.reportValidity();
}

export function clearMarks(scope: Element): void {
  marked.get(scope)?.();
}

export function markInputs(scope: Element, marks: readonly (readonly [Markable, string])[], until?: AbortSignal): void {
  clearMarks(scope);
  if (marks.length === 0) return;
  const notes: Note[] = [];
  for (const [input, words] of marks) {
    input.setCustomValidity(words);
    const field = input as HTMLInputElement;
    const note = typeof field.getRootNode === 'function' ? noteFor(field) : undefined;
    if (note === undefined) continue;
    // A field that already has the focus is not read again, so then the message has to announce itself.
    note.refuse(words, (field.getRootNode() as Document).activeElement !== field);
    inNote.add(input);
    notes.push(note);
  }
  const off = (): void => {
    for (const [input] of marks) {
      input.setCustomValidity('');
      inNote.delete(input);
    }
    for (const note of notes) note.refuse();
    for (const at of heard) {
      at.removeEventListener('input', off, true);
      at.removeEventListener('change', off, true);
    }
    until?.removeEventListener('abort', off);
    marked.delete(scope);
  };
  until?.addEventListener('abort', off);
  // Heard first, before a field's own block judges what was typed. A control joined to a form from elsewhere is in the same box.
  const form = typeof scope.querySelector === 'function' ? formOf(scope) : null;
  const heard: EventTarget[] = [scope, ...(form === null ? [] : [...form.elements].filter(one => !scope.contains(one)))];
  for (const at of heard) {
    at.addEventListener('input', off, true);
    at.addEventListener('change', off, true);
  }
  marked.set(scope, off);
}
