/** The box whose fields belong to an action: the nearest real form, or else the nearest card. */
const FIELD_SCOPE = 'ir-form, form, ir-card';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** A tick box or radio that is not ticked sends nothing, and neither does a file control. */
function sends(control: Control): boolean {
  if (!(control instanceof HTMLInputElement)) return true;
  if (control.type === 'file') return false;
  return (control.type !== 'checkbox' && control.type !== 'radio') || control.checked;
}

/**
 * Reads what was typed into the fields around the element that asked for an action.
 *
 * Fields named in `required` must be filled. The browser's own validation does the checking and
 * shows its own message, so no words are needed here. Gives `undefined` when a field is not valid.
 */
export function collectFields(origin: Element, required: readonly string[] = []): Readonly<Record<string, string>> | undefined {
  const scope = origin.closest(FIELD_SCOPE) ?? origin.ownerDocument.body;
  const inputs = [...scope.querySelectorAll<Control>('input[name], select[name], textarea[name]')].filter(control => control.name !== '');
  // A field the call needs must be filled. A field the page itself marked as required stays required.
  for (const input of inputs) if (required.includes(input.name)) input.required = true;
  const invalid = inputs.find(input => !input.checkValidity());
  if (invalid !== undefined) {
    invalid.reportValidity();
    return undefined;
  }
  return Object.fromEntries(inputs.filter(sends).map(input => [input.name, input.value]));
}
