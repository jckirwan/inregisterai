/**
 * A link that cannot be used (`disabled`): it has no address, so nothing can follow it, and it is still said as a link, stays in
 * the Tab order and says why. `base.ts` does the rest, as for any disabled control: `aria-disabled`, the reason and the look.
 */
export function disabledLink(link: HTMLAnchorElement, off: boolean): void {
  if (off) {
    link.removeAttribute('href');
    link.setAttribute('role', 'link');
    link.setAttribute('tabindex', '0');
    link.dataset['irOff'] = '';
  } else if (link.dataset['irOff'] !== undefined) {
    link.removeAttribute('role');
    link.removeAttribute('tabindex');
    delete link.dataset['irOff'];
  }
}
