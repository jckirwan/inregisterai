/** What `ir-data-tree` knows about its rows, with no page: reading nested data, ticks, moves, finding and columns. */

/** One row, and what is in it. */
export interface TreeNode {
  readonly value: string;
  /** A person may rename a row. */
  label: string;
  readonly detail: string;
  readonly tone: string;
  readonly href: string;
  readonly reason: string;
  /** Cannot be chosen, ticked or moved: said so, or outside the bounds. */
  off: boolean;
  /** Has rows the page has not given yet. */
  readonly more: boolean;
  /** As it was given, so a moved or renamed tree is handed back with all its fields. */
  raw: Readonly<Record<string, unknown>>;
  /** Its rows are below the levels shown. */
  readonly cut?: boolean;
  children: TreeNode[];
  parent: TreeNode | undefined;
}

export interface Bounds {
  readonly first: string;
  readonly last: string;
  /** Why a row outside the bounds cannot be used. */
  readonly outside: string;
  /** How many levels are shown; 0 for all of them. */
  readonly depth?: number;
}

const NO_BOUNDS: Bounds = { first: '', last: '', outside: '' };
/** Deeper than this is not drawn, so data that holds itself still ends. */
const DEPTH = 100;

const said = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');

/** A list handed as a property, or written as JSON in an attribute. Anything else is no list. */
export function listIn(value: unknown): readonly unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim().startsWith('[')) return [];
  try {
    const read: unknown = JSON.parse(value);
    return Array.isArray(read) ? read : [];
  } catch {
    return [];
  }
}

/** Reads nested rows. A row with no value of its own is told apart by the words down to it. */
export function parse(items: unknown, bounds: Bounds = NO_BOUNDS, parent?: TreeNode, depth = 0): TreeNode[] {
  if (depth >= DEPTH) return [];
  const out: TreeNode[] = [];
  for (const one of listIn(items)) {
    if (typeof one !== 'object' || one === null) continue;
    const raw = one as Record<string, unknown>;
    const label = said(raw['label']);
    const at = said(raw['at']);
    const cut = (bounds.depth ?? 0) > 0 && depth + 1 >= bounds.depth!;
    const outside = at !== '' && ((bounds.first !== '' && at < bounds.first) || (bounds.last !== '' && at > bounds.last));
    const node: TreeNode = {
      value: said(raw['value']) || (parent === undefined ? label : `${parent.value}/${label}`),
      label,
      detail: said(raw['detail']),
      tone: said(raw['tone']),
      href: said(raw['href']),
      reason: said(raw['reason']) || (outside ? bounds.outside : ''),
      off: raw['disabled'] === true || outside,
      more: raw['more'] === true && !cut,
      cut,
      raw,
      children: [],
      parent,
    };
    node.children = cut ? [] : parse(raw['items'], bounds, node, depth + 1);
    // A row whose every row is outside the bounds has nothing to open it for.
    if (!node.off && node.children.length > 0 && bounds.outside !== '' && node.children.every(child => child.off && child.reason === bounds.outside)) node.off = true;
    out.push(node);
  }
  return out;
}

/** Any JSON value as rows: each key with its value, a text value in quotes so it is told from a number without colour. */
export function rowsOfData(data: unknown, path = '', depth = 0): Record<string, unknown>[] {
  let read = data;
  if (depth === 0 && typeof read === 'string') {
    try {
      read = JSON.parse(read);
    } catch {
      return [];
    }
  }
  if (typeof read !== 'object' || read === null || depth >= DEPTH) return [];
  const list = Array.isArray(read);
  return Object.entries(read as Record<string, unknown>).map(([key, value]) => {
    const value_ = `${path}/${key}`;
    if (typeof value === 'object' && value !== null) {
      const size = Object.keys(value).length;
      return { value: value_, label: key, detail: Array.isArray(value) ? `[${size}]` : `{${size}}`, items: rowsOfData(value, value_, depth + 1) };
    }
    const tone = typeof value === 'string' ? 'success' : typeof value === 'number' ? 'action' : 'warning';
    return { value: value_, label: list ? key : `${key}:`, detail: JSON.stringify(value) ?? 'null', tone };
  });
}

export function byValue(roots: readonly TreeNode[]): Map<string, TreeNode> {
  const found = new Map<string, TreeNode>();
  const walk = (nodes: readonly TreeNode[]): void => {
    for (const node of nodes) {
      if (!found.has(node.value)) found.set(node.value, node);
      walk(node.children);
    }
  };
  walk(roots);
  return found;
}

/** A row and every row above it, the top one first. */
export function chainOf(node: TreeNode | undefined): TreeNode[] {
  const chain: TreeNode[] = [];
  for (let at = node; at !== undefined; at = at.parent) chain.unshift(at);
  return chain;
}

export type Tick = 'true' | 'false' | 'mixed';

/**
 * How each row is ticked. A row is ticked when it is named, when a row above it is, or when every row in it that can be
 * ticked is. A row that cannot be ticked, and what is in it, is ticked only when it is named itself.
 */
export function tickStates(roots: readonly TreeNode[], ticked: ReadonlySet<string>): Map<TreeNode, Tick> {
  const states = new Map<TreeNode, Tick>();
  const walk = (node: TreeNode, above: boolean, off: boolean): boolean => {
    const out = off || node.off;
    const own = ticked.has(node.value) || (!out && above);
    let some = false;
    for (const child of node.children) some = walk(child, !out && own, out) || some;
    const open = node.children.filter(child => !child.off);
    const all = !out && open.length > 0 && open.every(child => states.get(child) === 'true');
    const state: Tick = own || all ? 'true' : some ? 'mixed' : 'false';
    states.set(node, state);
    return state !== 'false';
  };
  for (const node of roots) walk(node, false, false);
  return states;
}

/** The values ticked after a press on one row. Rows that cannot be ticked, and what is in them, stay as they were. */
export function toggleTick(roots: readonly TreeNode[], ticked: ReadonlySet<string>, node: TreeNode): string[] {
  const states = tickStates(roots, ticked);
  const on = states.get(node) !== 'true';
  const now = new Set(ticked);
  for (const [one, state] of states) if (state === 'true') now.add(one.value);
  const set = (one: TreeNode): void => {
    if (one.off) return;
    if (on) now.add(one.value);
    else now.delete(one.value);
    one.children.forEach(set);
  };
  set(node);
  for (let branch = node.parent; branch !== undefined; branch = branch.parent) {
    if (branch.off) continue;
    if (branch.children.every(child => child.off || now.has(child.value))) now.add(branch.value);
    else now.delete(branch.value);
  }
  return [...now];
}

/** Moves a row into another, or to the top with no parent, at a place from 0. A row never goes into itself. */
export function move(roots: TreeNode[], node: TreeNode, parent: TreeNode | undefined, index: number): boolean {
  if (node.off || parent?.off === true || chainOf(parent).includes(node)) return false;
  const from = node.parent?.children ?? roots;
  const to = parent?.children ?? roots;
  const was = from.indexOf(node);
  if (was < 0) return false;
  let at = Math.max(0, Math.min(index, to.length));
  if (from === to && was < at) at -= 1;
  if (from === to && was === at) return false;
  from.splice(was, 1);
  to.splice(at, 0, node);
  node.parent = parent;
  return true;
}

/** The tree as data again, in the order it now stands. */
export function asData(nodes: readonly TreeNode[]): Record<string, unknown>[] {
  // Rows below the levels shown go back as they came.
  return nodes.map(node => (!node.cut && (node.children.length > 0 || 'items' in node.raw) ? { ...node.raw, items: asData(node.children) } : { ...node.raw }));
}

/** One row as it is shown: how deep, its place among its siblings, and which levels above it go on below. */
export interface Shown {
  readonly node: TreeNode;
  readonly level: number;
  readonly place: number;
  readonly size: number;
  readonly goesOn: readonly boolean[];
}

/**
 * The rows to show: those in open rows. While words are looked for, only rows that hold them, the rows above those, and what
 * is in them, with the way to each match open.
 */
export function shown(roots: readonly TreeNode[], open: ReadonlySet<string>, find = ''): Shown[] {
  const words = find.trim().toLocaleLowerCase();
  const matches = (node: TreeNode): boolean => `${node.label} ${node.detail}`.toLocaleLowerCase().includes(words);
  const holds = new Map<TreeNode, boolean>();
  const inside = (node: TreeNode): boolean => {
    let found = holds.get(node);
    if (found === undefined) holds.set(node, (found = node.children.some(child => matches(child) || inside(child))));
    return found;
  };
  const out: Shown[] = [];
  const walk = (nodes: readonly TreeNode[], goesOn: readonly boolean[], under: boolean): void => {
    const kept = words === '' || under ? nodes : nodes.filter(node => matches(node) || inside(node));
    kept.forEach((node, index) => {
      out.push({ node, level: goesOn.length + 1, place: index + 1, size: kept.length, goesOn: [...goesOn, index < kept.length - 1] });
      const unfolded = words !== '' && inside(node);
      if (unfolded || open.has(node.value)) walk(node.children, [...goesOn, index < kept.length - 1], under || (words !== '' && matches(node)));
    });
  };
  walk(roots, [], false);
  return out;
}

/** The columns to show: the top rows, then what is in each open row on the way to the one last opened. */
export function columnsOf(roots: readonly TreeNode[], last: TreeNode | undefined): Shown[][] {
  const column = (nodes: readonly TreeNode[], level: number): Shown[] => nodes.map((node, index) => ({ node, level, place: index + 1, size: nodes.length, goesOn: [] }));
  const out = [column(roots, 1)];
  chainOf(last).forEach((node, index) => {
    if (node.children.length > 0) out.push(column(node.children, index + 2));
  });
  return out;
}
