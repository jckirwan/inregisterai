import { drawIcon } from './icons.ts';

/**
 * Where a link opens (0048): `here`, the default, or `new`, a new window or tab. One setting, `opens`, on every block that
 * draws a link (`link`, `outside-link`), with the same words, `newwindowlabel`. The links of `rich-text` take it one by
 * one, as `opens` on the part that is the link (issue 352).
 *
 * With `new` and its words, the link gets `target="_blank"` and `rel="noopener noreferrer"`, so the new page cannot reach
 * back into this one, and the words follow the link's name for a screen reader (WCAG 3.2.5, technique G201). With no
 * words it opens here: nobody is moved to a new window without being told. The check refuses that use (IR136).
 */
export function opensNew(block: Element, opens: unknown = block.getAttribute('opens')): boolean {
  return opens === 'new' && (block.getAttribute('newwindowlabel') ?? '').trim() !== '';
}

/** Sets or takes away `target` and `rel` on the link. */
export function markOpens(link: HTMLAnchorElement, fresh: boolean): void {
  if (fresh) {
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
  } else {
    link.removeAttribute('target');
    link.removeAttribute('rel');
  }
}

/** The words that say a link opens a new window, for a screen reader only. A space first, so they are read as words of their own. */
export function newWindowWords(block: Element): HTMLElement {
  const told = document.createElement('span');
  told.className = 'ir:sr-only';
  told.dataset['irNewwindow'] = '';
  told.textContent = ` ${(block.getAttribute('newwindowlabel') ?? '').trim()}`;
  return told;
}

/** The brand's symbol for a link that opens a new window, drawn after the words of a block that shows icons. Hidden from a screen reader. */
export function newWindowIcon(): HTMLElement {
  const icon = drawIcon('external-link');
  icon.dataset['irNewwindowIcon'] = '';
  return icon;
}
