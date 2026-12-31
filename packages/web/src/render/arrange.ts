/** Putting nodes in order with as few moves as can be, for the page drawer and for a block that places what it holds. */

/** Moves a node the container already holds to sit before another, or at the end. */
export type Move = (node: Node, before: Node | null) => void;

/**
 * Puts the nodes a container should hold in order, moving as few as it can. The longest run of them already in order stays
 * where it is; each other one is put after the one before it. A node moved in the DOM loses focus in a browser, so the fewer
 * the better. Nodes the container holds that are not in the list (a block's own inner parts, a block going out) are left be.
 */
export function arrange(container: ParentNode, desired: readonly Node[], move?: Move): void {
  // Most blocks hold nothing of the drawer's, and a long list has thousands of them (issue 362).
  if (desired.length === 0) return;
  const rank = new Map<Node, number>();
  const placed = desired.filter(node => node.parentNode !== null);
  if (!placed.every(node => node.parentNode === container)) {
    spread(container, desired);
    return;
  }
  let index = 0;
  for (let at = container.firstChild; at !== null; at = at.nextSibling) rank.set(at, (index += 1));
  const keep = longestRun(desired.map(node => (node.parentNode === null ? -1 : (rank.get(node) ?? -1))));
  const first = desired.findIndex((_, index) => keep.has(index));
  desired.forEach((node, index) => {
    if (keep.has(index)) return;
    const before = desired[index - 1];
    if (move !== undefined && node.parentNode === container) move(node, before !== undefined ? before.nextSibling : first >= 0 ? (desired[first] as Node) : null);
    else if (before !== undefined) (before as ChildNode).after(node);
    else if (first >= 0) (desired[first] as ChildNode).before(node);
    else container.appendChild(node);
  });
}

/**
 * A block moved what it holds into elements of its own, such as a dialog that puts each slot in its own region (issue 184).
 * Where each one goes is the block's to say, so a node already placed stays in the element it is in, and is only kept in
 * order with the nodes beside it there. Taking it out to put it beside a node of another slot would move it out of its region,
 * and take it out of the page and put it back on every walk. A new node goes after the one before it, as before.
 */
function spread(container: ParentNode, desired: readonly Node[]): void {
  const by = new Map<ParentNode, Node[]>();
  for (const node of desired) {
    const parent = node.parentNode;
    if (parent === null) continue;
    by.set(parent, [...(by.get(parent) ?? []), node]);
  }
  for (const [parent, nodes] of by) arrange(parent, nodes);
  desired.forEach((node, index) => {
    if (node.parentNode !== null) return;
    // Only a node of the same slot says where this one goes: one of another slot is in another place, such as a field's other end.
    const beside = (next: Node): boolean => next.parentNode !== null && slotOf(next) === slotOf(node);
    let before: Node | undefined;
    for (let at = index - 1; at >= 0 && before === undefined; at -= 1) if (beside(desired[at] as Node)) before = desired[at];
    const after = before === undefined ? desired.slice(index + 1).find(beside) : undefined;
    if (before !== undefined) (before as ChildNode).after(node);
    else if (after !== undefined) (after as ChildNode).before(node);
    // Alone in its slot: the block sees it arrive and puts it in its place.
    else container.appendChild(node);
  });
}

const slotOf = (node: Node): string | undefined => (node as Partial<HTMLElement>).dataset?.['irSlot'];

/** The places of the longest run of values that only go up, ignoring the negative ones. */
function longestRun(values: readonly number[]): Set<number> {
  const tails: number[] = [];
  const back: number[] = values.map(() => -1);
  values.forEach((value, index) => {
    if (value < 0) return;
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((values[tails[middle] ?? 0] ?? 0) < value) low = middle + 1;
      else high = middle;
    }
    if (low > 0) back[index] = tails[low - 1] ?? -1;
    tails[low] = index;
  });
  const keep = new Set<number>();
  for (let at = tails[tails.length - 1] ?? -1; at >= 0; at = back[at] ?? -1) keep.add(at);
  return keep;
}
