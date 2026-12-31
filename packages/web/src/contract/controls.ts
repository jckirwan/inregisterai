/** Which controls belong to a press: the ones in its box, and for a form the ones joined to it from elsewhere. */
export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The form a box is or draws, if it is one. */
export const formOf = (box: Element): HTMLFormElement | null => (box.localName === 'form' ? (box as HTMLFormElement) : box.localName === 'ir-form' ? box.querySelector<HTMLFormElement>(':scope > form') : null);

/**
 * The named controls of a box, in page order. A form also has the ones joined to it from elsewhere (`join-form`, or the
 * browser's own `form` attribute), and not one joined away to another form, unless that form stands inside this one.
 */
export function controlsOf(box: Element): Control[] {
  const within = [...box.querySelectorAll<Control>('input[name], select[name], textarea[name]')].filter(control => control.name !== '');
  const form = formOf(box);
  if (form === null) return within;
  const own = within.filter(control => !control.hasAttribute('form') || control.form === form || (control.form !== null && form.contains(control.form)));
  const joined = [...form.elements].filter((one): one is Control => /^(input|select|textarea)$/.test(one.localName) && (one as Control).name !== '' && !box.contains(one));
  return joined.length === 0 ? own : [...own, ...joined].sort((one, other) => (one.compareDocumentPosition(other) & 4 ? -1 : 1));
}

/** The mark a field puts on a control that has been a password, so showing it does not make it any less a secret. */
export const SECRET_MARK = 'data-ir-secret';

/** An `autocomplete` token whose field holds a secret: a password, a one-time code, or any of a payment card's. */
const SECRET_TOKEN = /password|^one-time-code$|^cc-/;

/**
 * Whether what a control holds must not be handed on: it is or has been a password, it is hidden, or it asks `autocomplete`
 * for a secret. The tokens are read in any letter case.
 */
export function isSecretControl(control: Element): boolean {
  if (control.hasAttribute(SECRET_MARK)) return true;
  if (control instanceof HTMLInputElement && (control.type === 'password' || control.type === 'hidden')) return true;
  return (control.getAttribute('autocomplete') ?? '').toLowerCase().split(/\s+/).some(token => SECRET_TOKEN.test(token));
}
