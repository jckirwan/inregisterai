/** Raised by an `ir-option` when its words or value change, so the block that holds it can draw its choices again. */
export const OPTION_CHANGED = 'ir-option-change';

/** The id of the list a `suggestions` block of this name draws. Its own ending, so a field of the same name never has the same id. */
export const suggestionsId = (name: string | null): string | null => (name === null || name === '' ? null : `${name}-suggestions`);

/**
 * The real `<option>` elements for the `ir-option` blocks placed straight inside a block.
 * The words are set with textContent, so they are never read as markup.
 */
export function nativeOptions(host: Element): HTMLOptionElement[] {
  return [...host.children]
    .filter(child => child.localName === 'ir-option')
    .map(child => {
      const option = document.createElement('option');
      option.value = child.getAttribute('value') ?? '';
      const label = child.getAttribute('label') ?? '';
      // The browser's own list cannot show a second line beside a disabled choice, so its reason is part of its words (0024).
      const reason = child.getAttribute('disabled') === 'true' ? (child.getAttribute('reason') ?? '') : '';
      option.textContent = reason === '' ? label : `${label} (${reason})`;
      option.disabled = child.getAttribute('disabled') === 'true';
      return option;
    });
}
