/**
 * The words the layer puts on fields that do not fit their constraints (0125). They are the input's own custom validity, so
 * the browser shows them, reads them out and moves focus as it does for its own rules. They come off as soon as anything in
 * the same box changes, since one rule may look at two fields.
 */
type Markable = Pick<HTMLInputElement, 'setCustomValidity'>;

const marked = new WeakMap<Element, () => void>();

export function clearMarks(scope: Element): void {
  marked.get(scope)?.();
}

export function markInputs(scope: Element, marks: readonly (readonly [Markable, string])[]): void {
  clearMarks(scope);
  if (marks.length === 0) return;
  for (const [input, words] of marks) input.setCustomValidity(words);
  const off = (): void => {
    for (const [input] of marks) input.setCustomValidity('');
    scope.removeEventListener('input', off, true);
    scope.removeEventListener('change', off, true);
    marked.delete(scope);
  };
  // Heard first, before a field's own block judges what was typed.
  scope.addEventListener('input', off, true);
  scope.addEventListener('change', off, true);
  marked.set(scope, off);
}
