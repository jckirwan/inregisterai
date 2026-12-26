/** The box whose fields belong to an action: the nearest real form, or else the nearest card. */
const FIELD_SCOPE = 'ir-form, form, ir-card';

import { clearMarks } from './marks.ts';

export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The box whose fields belong to what was pressed, or the whole page when there is none. */
export const scopeOf = (origin: Element): Element => origin.closest(FIELD_SCOPE) ?? origin.ownerDocument.body;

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
 * shows its own message, so no words are needed here. Gives `undefined` when a field is not valid,
 * and hands that field to `refused`, so the caller can say which it was: the browser shows nothing for a field it cannot focus.
 * `judge` runs before the browser looks, so the words a constraint puts on a field are shown as the browser's own are (0125).
 */
export function collectFields(
  origin: Element,
  required: readonly string[] = [],
  refused?: (name: string, message: string) => void,
  judge?: (scope: Element, inputs: readonly Control[]) => void,
): Readonly<Record<string, string>> | undefined {
  const scope = scopeOf(origin);
  const inputs = [...scope.querySelectorAll<Control>('input[name], select[name], textarea[name]')].filter(control => control.name !== '');
  // A field the call needs must be filled. A field the page itself marked as required stays required.
  for (const input of inputs) if (required.includes(input.name)) input.required = true;
  // Words another press left are not this one's.
  clearMarks(scope);
  judge?.(scope, inputs);
  const invalid = inputs.find(input => !input.checkValidity());
  if (invalid !== undefined) {
    refused?.(invalid.name, invalid.validationMessage);
    invalid.reportValidity();
    return undefined;
  }
  return valuesOf(inputs);
}

/** The files chosen in each file field a `must` names, as the rules read them: their type and size (0125). They are not sent. */
export function filesOf(inputs: readonly Control[], must: Readonly<Record<string, unknown>> | undefined): Readonly<Record<string, unknown>> {
  const chosen = inputs.filter((control): control is HTMLInputElement => control instanceof HTMLInputElement && control.type === 'file' && must !== undefined && Object.hasOwn(must, control.name));
  return Object.fromEntries(chosen.map(control => [control.name, [...(control.files ?? [])].map(({ type, size }) => ({ type, size }))]));
}

/** What these fields would send, by name. */
export function valuesOf(inputs: readonly Control[]): Readonly<Record<string, string>> {
  return Object.fromEntries(inputs.filter(sends).map(input => [input.name, input.value]));
}
