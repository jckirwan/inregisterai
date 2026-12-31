/**
 * How the atoms' stylesheet knows the product's own elements (record 0076). Each marks itself with one attribute when it
 * goes on the page, and the stylesheet's rules ask for that attribute above an element, not for a list of element names.
 */
export const ATOM_ATTRIBUTE = 'data-ir-atom';

/** A site's own atom marks an element of its own with this, and the stylesheet's reset does not reach what is inside it. */
export const NO_RESET_ATTRIBUTE = 'data-ir-no-reset';

/** The product's own atoms, and the page element. A test holds it to the definition. */
export const OWN_ELEMENTS: ReadonlySet<string> = new Set(
  'amount announce audio avatar badge bar brand-section busy button card checkbox code-sample colour-field colour-panel columns container data-tree date-field date-time day-grid dial disclosure divider embed field-error field-group field-hint field-label figure file-field file-preview form gradient-field heading highlight icon image inline-code key layer link list masonry meter number-field option option-group outside-link overlay page placeholder plot progress qr-code quote radio ratio-box region rich-text rich-text-editor row schedule scroll-box segment-field select skip-link slider spacer stack status-dot suggestions switch table tag term-list text text-area text-field time-field toggle-button video watermark'.split(' ').map(name => `ir-${name}`),
);

/** Marks one of the product's own elements. A company's own block is not marked: the release's stylesheet was never written for it. */
export function markAtom(element: Element): void {
  if (OWN_ELEMENTS.has(element.localName) && !element.hasAttribute(ATOM_ATTRIBUTE)) element.setAttribute(ATOM_ATTRIBUTE, '');
}
