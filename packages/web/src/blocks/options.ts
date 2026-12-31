/** Raised by an `ir-option` when its words or value change, so the block that holds it can draw its choices again. */
export const OPTION_CHANGED = 'ir-option-change';

/** The id of the list a `suggestions` block of this name draws. Its own ending, so a field of the same name never has the same id. */
export const suggestionsId = (name: string | null): string | null => (name === null || name === '' ? null : `${name}-suggestions`);

/** One real `<option>` for an `ir-option` block. The words are set with textContent, so they are never read as markup. */
function nativeOption(child: Element): HTMLOptionElement {
  const option = document.createElement('option');
  option.value = child.getAttribute('value') ?? '';
  const label = child.getAttribute('label') ?? '';
  // The browser's own list cannot show a second line beside a disabled choice, so its reason is part of its words (0024).
  const reason = child.getAttribute('disabled') === 'true' ? (child.getAttribute('reason') ?? '') : '';
  option.textContent = reason === '' ? label : `${label} (${reason})`;
  option.disabled = child.getAttribute('disabled') === 'true';
  return option;
}

/**
 * The real `<option>` elements for the `ir-option` blocks placed straight inside a block. With `grouped`, an `ir-option-group`
 * there becomes a real `<optgroup>` named by its label. A list of suggestions has no groups, so it asks for none.
 */
export function nativeOptions(host: Element): HTMLOptionElement[];
export function nativeOptions(host: Element, grouped: true): (HTMLOptionElement | HTMLOptGroupElement)[];
export function nativeOptions(host: Element, grouped = false): (HTMLOptionElement | HTMLOptGroupElement)[] {
  return [...host.children].flatMap((child): (HTMLOptionElement | HTMLOptGroupElement)[] => {
    if (child.localName === 'ir-option') return [nativeOption(child)];
    if (child.localName !== 'ir-option-group') return [];
    const options = [...child.children].filter(one => one.localName === 'ir-option').map(nativeOption);
    if (!grouped) return options;
    const group = document.createElement('optgroup');
    group.label = child.getAttribute('label') ?? '';
    group.append(...options);
    return [group];
  });
}
