/**
 * The lines between the items of a row or a stack (0208): one after each item but the last, the block's own, hidden from a
 * screen reader since the order of the items already says where one ends. They are put right again whenever the page adds,
 * removes or moves an item. A block that never names them is not touched.
 */

/** What marks a line the block drew, so it is never taken for an item. */
const RULE = 'irRule';

export const LINES_BETWEEN = ['solid', 'dashed', 'dotted'] as const;

/** `line` is empty for none. `classes` draws one line. */
export function drawBetween(host: HTMLElement, line: string, classes: string): void {
  // A block that names none, and never did, is not gone through.
  if (line === '' && host.querySelector(':scope > [data-ir-rule]') === null) return;
  const children = [...host.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
  const own = (child: HTMLElement): boolean => child.dataset[RULE] !== undefined;
  const items = children.filter(child => !own(child));
  const kept = children.filter(own);
  const wanted = line === '' ? [] : items.slice(0, -1);
  if (kept.length === wanted.length && wanted.every((item, index) => item.nextElementSibling === kept[index]) && kept.every(rule => rule.dataset[RULE] === line && rule.className === classes && rule.childNodes.length === 0 && rule.getAttributeNames().length === 3)) return;
  for (const old of kept) old.remove();
  for (const item of wanted) {
    const rule = host.ownerDocument.createElement('span');
    rule.setAttribute('aria-hidden', 'true');
    rule.dataset[RULE] = line;
    rule.className = classes;
    item.after(rule);
  }
}
