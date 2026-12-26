/**
 * The words the layer puts on fields that do not fit their constraints (0125). They are the input's own custom validity, so
 * the browser shows them, reads them out and moves focus as it does for its own rules. They come off as soon as anything in
 * the same box changes, since one rule may look at two fields, and when the visitor who was typing leaves.
 */
type Markable = Pick<HTMLInputElement, 'setCustomValidity'>;

const marked = new WeakMap<Element, () => void>();
/** The inputs whose words stand in a `field-error` on the page, so no bubble says them a second time. */
const inNote = new WeakSet<Markable>();

/** The `field-error` written for an input: the one whose `for` is the input's id, in the tree the input is in. */
function noteFor(input: HTMLInputElement): Element | undefined {
  if (!input.id) return undefined;
  const tree = input.getRootNode() as ParentNode;
  return [...tree.querySelectorAll('ir-field-error')].find(note => note.getAttribute('for') === input.id);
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
  const notes: Element[] = [];
  for (const [input, words] of marks) {
    input.setCustomValidity(words);
    const field = input as HTMLInputElement;
    const note = typeof field.getRootNode === 'function' ? noteFor(field) : undefined;
    if (note === undefined) continue;
    // A field that already has the focus is not read again, so then the message has to announce itself.
    if ((field.getRootNode() as Document).activeElement !== field) note.setAttribute('data-quiet', '');
    note.setAttribute('data-refused', words);
    inNote.add(input);
    notes.push(note);
  }
  const off = (): void => {
    for (const [input] of marks) {
      input.setCustomValidity('');
      inNote.delete(input);
    }
    for (const note of notes) {
      note.removeAttribute('data-refused');
      note.removeAttribute('data-quiet');
    }
    scope.removeEventListener('input', off, true);
    scope.removeEventListener('change', off, true);
    until?.removeEventListener('abort', off);
    marked.delete(scope);
  };
  until?.addEventListener('abort', off);
  // Heard first, before a field's own block judges what was typed.
  scope.addEventListener('input', off, true);
  scope.addEventListener('change', off, true);
  marked.set(scope, off);
}
