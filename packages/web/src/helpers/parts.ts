/** What the helpers share: how a value is read as words, a number or a list, and how two are compared. */
import { spend } from '../work.ts';

/**
 * The code behind one named helper: the value it is passed, its args, and the page's language, which only the helpers that
 * order words read (0074). It must be pure.
 */
export type HelperCode = (value: unknown, args: Readonly<Record<string, unknown>>, language: string) => unknown;

/** What the helpers have said on the console, each once and not on every draw. Never a value: it may be a visitor's. */
export const said = new Set<string>();

/** The most things said, so a site with many wrong helpers cannot flood the console. */
export const MOST_SAID = 50;

export function sayOnce(message: string, how: 'warn' | 'error' = 'error'): void {
  if (said.size >= MOST_SAID || said.has(message)) return;
  said.add(message);
  console[how](`InRegisterAi: ${message}`);
}

/**
 * A value as words, for a name, a key or a tone. Only a plain value has any: `String` runs a group's own `toString`, and a
 * backend may answer with a field of that name, which would throw while the page is drawn.
 */
export const nameOf = (value: unknown): string => (typeof value === 'object' && value !== null ? '' : String(value));

/** A value as a number, or not one. A list or a group is not one, for the same reason. */
export const asNumber = (value: unknown): number => (typeof value === 'object' && value !== null ? Number.NaN : Number(value));

/** The names of the fields of each group compared in one operation, read once: a wide group is slow to read. */
let fields = new WeakMap<object, readonly string[]>();

export function fieldsOf(group: object): readonly string[] {
  let names = fields.get(group);
  if (names === undefined) {
    names = Object.keys(group);
    spend(names.length);
    fields.set(group, names);
  }
  return names;
}

/** Words that are read letter by letter. */
export function letters(text: string): string {
  spend(1 + text.length);
  return text;
}

/** A part of `join`: words as they are, a number as its digits, anything else as nothing. */
export const words = (value: unknown): string => (typeof value === 'string' ? letters(value).trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');

/** The key of an item of a list, as words, or nothing when it has none. */
export const keyOf = (item: unknown): string | undefined => (typeof item === 'object' && item !== null && Object.hasOwn(item, 'key') ? nameOf((item as { key: unknown }).key) : undefined);

/** A list as it is, or an empty one for anything else, so a value left out is a list with nothing in it. */
export function listOf(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) return [];
  spend(value.length);
  return value as unknown[];
}

/** A finite number, or nothing. A number written as words is not a number here. */
export const numberOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** A value a list has nothing to say about: left out, null, empty words, an empty list or not a number (0074). */
export const missing = (value: unknown): boolean => value === undefined || value === null || value === '' || Number.isNaN(value) || (Array.isArray(value) && value.length === 0);

/** A field of an item, by its name: only the item's own, never `constructor` or what every object has. */
export const fieldOf = (item: unknown, name: string): unknown => (typeof item === 'object' && item !== null && Object.hasOwn(item, name) ? (item as Record<string, unknown>)[name] : undefined);

/** The numbers of a list added up, or of one field of its items when a field is named. What is not a number counts as nothing. */
export function sumOf(list: readonly unknown[], field: string): number {
  if (field !== '') spend(list.length);
  return list.reduce<number>((sum, item) => sum + (numberOf(field === '' ? item : fieldOf(item, field)) ?? 0), 0);
}

/** One name or a list of names, as a list. */
export const namesOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? listOf(value) : [value]);

/** The most things of one kind kept once made: a page has a language or two, and more would only fill memory. */
export const MOST_KEPT = 20;

/** What was made for this name, or makes it. The oldest goes when there are too many. */
export function keptIn<T>(kept: Map<string, T>, name: string, make: () => T): T {
  const known = kept.get(name);
  if (known !== undefined) return known;
  // As dear as looking at some thousands of items.
  spend(5000);
  const made = make();
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value as string);
  kept.set(name, made);
  return made;
}

/** The most items a helper that makes a run of things gives. */
export const MOST_MADE = 1000;

/** A group as it is, or nothing. */
export const groupOf = (value: unknown): Readonly<Record<string, unknown>> | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined);

/**
 * A list drawn as a tree, put in order among those under the same one, each keeping the items under it (0253). `depth` is the
 * field that says how deep an item is, from 1.
 */
export function sortedTree<Item>(items: readonly Item[], depth: string, compare: (one: Item, other: Item) => number): Item[] {
  interface Node {
    readonly item: Item;
    readonly under: Node[];
  }
  const top: Node[] = [];
  const above: { readonly depth: number; readonly under: Node[] }[] = [];
  for (const item of items) {
    const deep = numberOf(fieldOf(item, depth)) ?? 1;
    while (above.length > 0 && above[above.length - 1]!.depth >= deep) above.pop();
    const node: Node = { item, under: [] };
    (above[above.length - 1]?.under ?? top).push(node);
    above.push({ depth: deep, under: node.under });
  }
  // Walked with a list of its own, not by calling itself: data says how deep the tree goes.
  const out: Item[] = [];
  const left: Node[] = [];
  const add = (nodes: Node[]): void => {
    nodes.sort((one, other) => compare(one.item, other.item));
    for (let at = nodes.length - 1; at >= 0; at -= 1) left.push(nodes[at]!);
  };
  add(top);
  for (let node = left.pop(); node !== undefined; node = left.pop()) {
    out.push(node.item);
    add(node.under);
  }
  return out;
}

/** What was read of a group holds for one operation: a page may change its data before the next. */
export function newOperation(): void {
  fields = new WeakMap();
}
