/**
 * With `list`, a box of blocks is a list to a screen reader, each block one of its items (0228). The role is put on the block
 * itself, so nothing is moved or wrapped and the grid lays out the same. A block with a role of its own keeps it.
 */
const OURS = new WeakSet<Element>();

export function listed(host: HTMLElement, on: boolean): void {
  if (!on && !OURS.has(host)) return;
  for (const one of [host, ...host.children]) {
    const role = one === host ? 'list' : 'listitem';
    if (on && !one.hasAttribute('role')) {
      one.setAttribute('role', role);
      OURS.add(one);
    } else if (!on && OURS.delete(one)) one.removeAttribute('role');
  }
}
