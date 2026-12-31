/** A link put into a waiting state from outside (`waiting`, record 0173): busy, not followed, a spinner over its words. */
import { RING } from './hold.ts';

const held = new WeakSet<HTMLAnchorElement>();

export function waitingLink(host: HTMLElement, link: HTMLAnchorElement): void {
  const on = host.getAttribute('waiting') === 'true';
  if (!on && !held.has(link)) return;
  if (!held.has(link)) {
    held.add(link);
    // Captured, so the press is stopped before a router hears of it.
    link.addEventListener('click', event => {
      if (host.getAttribute('waiting') !== 'true') return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
  for (const name of ['aria-busy', 'aria-disabled']) {
    if (on) link.setAttribute(name, 'true');
    else link.removeAttribute(name);
  }
  link.classList.toggle('ir:relative', on);
  // The words stay in their place, so the link keeps its width, and are still read. A link with no icon holds its words as
  // bare text, which cannot be hidden, so they are put in a span first.
  if (on) {
    for (const node of [...link.childNodes]) {
      if (node.nodeType !== 3 || node.textContent === '') continue;
      const span = link.ownerDocument.createElement('span');
      node.replaceWith(span);
      span.append(node);
    }
  }
  for (const part of link.children) if (!part.hasAttribute('data-ir-ring')) part.classList.toggle('ir:opacity-0', on);
  const ring = link.querySelector(':scope > [data-ir-ring]');
  if (!on) ring?.remove();
  else if (ring === null) {
    const made = link.ownerDocument.createElement('span');
    made.setAttribute('aria-hidden', 'true');
    made.dataset['irRing'] = '';
    made.className = RING;
    link.append(made);
  }
}
