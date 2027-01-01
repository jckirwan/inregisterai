/**
 * With `rank` a link is also a heading of that rank (0275). The block says so through the element's own internals, so the
 * anchor stays the one element the atom makes and keeps, no attribute of the host is handed down to it, and a screen reader
 * finds a card's title among the headings.
 */
const saying = new WeakMap<HTMLElement, ElementInternals>();

export function asHeading(host: HTMLElement): void {
  const rank = host.getAttribute('rank');
  const level = rank === '2' || rank === '3' || rank === '4' ? rank : null;
  let internals = saying.get(host);
  if (internals === undefined) {
    if (level === null || typeof host.attachInternals !== 'function') return;
    internals = host.attachInternals();
    saying.set(host, internals);
  }
  internals.role = level === null ? null : 'heading';
  internals.ariaLevel = level;
}
