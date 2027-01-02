import type { IrBlock } from './base.ts';
/**
 * Places and sizes one block from its own style attribute, where a class for each would grow every page's stylesheet. Every
 * value is a brand setting read by name, never a typed length. An empty value takes the property off again. The atoms' own
 * classes are important, so these are too.
 */
export function inline(element: HTMLElement, styles: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(styles)) {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value, 'important');
  }
}

/**
 * `boxwidth` and `boxheight` on a stack or a row (0206): the classes of the steps, then the size. The width never passes the
 * room and the height is the least it is. A block that names neither, and never did, is not touched.
 */
export function holdBox(element: IrBlock, width: string, height: string): void {
  const names = `${width} ${height}`.split(' ').filter(name => name !== '');
  // Only a block that was given a box has a style to take back.
  if (names.length === 0 && !element.hasAttribute('style')) return;
  element.holdClasses('box', names.join(' '));
  sizeBox(element, width !== '', height !== '', true);
}

/**
 * `boxwidth` on a control: that step wide, in a row that would grow it too, and never more than its room. A control that names
 * none, and never did, is not touched.
 */
export function holdWidth(element: IrBlock, width: string): void {
  if (width === '' && !element.hasAttribute('style')) return;
  element.holdClasses('box', width);
  const held = width === '' ? '' : 'min(var(--ir-box-width), 100%)';
  inline(element, { 'inline-size': width === '' ? '' : 'min(var(--ir-box-width), 100vw)', 'max-inline-size': held });
}

/**
 * The size of one box (0184), from the extent steps its classes set. A width is never more than the room there is. A height
 * is the least the box is when `least` is true, so nothing is cut.
 */
export function sizeBox(element: HTMLElement, width: boolean, height: boolean, least = false): void {
  inline(element, {
    // A share of the parent is no width while the parent is being sized by what it holds, so a width said as a share gave the
    // parent its words' width instead (in a row, or a stack as wide as what it holds). The screen is the definite ceiling.
    'inline-size': width ? 'min(var(--ir-box-width), 100vw)' : '',
    'max-inline-size': width ? '100%' : '',
    'block-size': height && !least ? 'var(--ir-box-height)' : '',
    'min-block-size': height && least ? 'var(--ir-box-height)' : '',
  });
}
