/**
 * A codemod over a page and its content (0057): the uses of two blocks that became compositions, and so take a list of
 * entries where they took a slot of blocks.
 *
 * - `sortable-list`: a slot of `text` blocks becomes `entries`, a list in the page's content of `{ key, label }`, one for each
 *   block, keyed by the last part of the content path its words came from.
 * - `tabs`: a slot of `disclosure` blocks becomes `tabs`, the same kind of list made from each summary, and what was inside each
 *   disclosure goes in the `panels` slot with `"key"` set to that tab's key, so the tabs pick it (0057). A `selected` place
 *   becomes the key of the tab at that place.
 *
 * The words move, in every language, from their own fields into the list (`<path>.entries`), and the page's content shape
 * follows. A field still read elsewhere on the page stays. It reads and writes cards as they sit in their files, in the
 * shorthand. A use it cannot read with certainty (words not from the page's content, words from two places, a block of another
 * kind, an `each` or `when`, a `selected` that is a bind) is left alone and named in `skipped`.
 */
type Json = unknown;
type JsonObject = Record<string, Json>;

const isObject = (value: Json): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the codemod did to one page and its content. */
export interface EntriesResult {
  readonly page: Json;
  /** The page's content files, by language, as they are after the change. */
  readonly content: Readonly<Record<string, Json>>;
  readonly changed: number;
  readonly skipped: readonly string[];
}

/** The one name and body of a placed block in the shorthand. The long form is not read. */
function read(node: Json): { name: string; body: JsonObject } | undefined {
  if (!isObject(node) || typeof node['use'] === 'string') return undefined;
  const keys = Object.keys(node);
  const name = keys[0];
  if (name === undefined || keys.length !== 1) return undefined;
  const body = node[name];
  return { name, body: isObject(body) ? body : Array.isArray(body) ? { children: body } : {} };
}

/** A content path, split into the part the list goes in and the field, from words such as `@content.molecules.tabs.first`. */
function contentPath(value: Json): { base: string; leaf: string } | undefined {
  if (typeof value !== 'string' || !value.startsWith('@content.')) return undefined;
  const parts = value.slice('@content.'.length).split('.');
  const leaf = parts.pop();
  if (leaf === undefined || parts.length === 0 || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(leaf)) return undefined;
  return { base: parts.join('.'), leaf };
}

/** The leaves of one list, which must all come from one place. */
function oneBase(paths: readonly ({ base: string; leaf: string } | undefined)[]): { base: string; leaves: string[] } | undefined {
  if (paths.length === 0 || paths.some(path => path === undefined)) return undefined;
  const found = paths as { base: string; leaf: string }[];
  const base = found[0]?.base ?? '';
  if (found.some(path => path.base !== base)) return undefined;
  const leaves = found.map(path => path.leaf);
  return new Set(leaves).size === leaves.length ? { base, leaves } : undefined;
}

/** Adds the item key to a block placed in a picked slot, in the shorthand. */
function keyed(node: Json, key: string): Json | undefined {
  const placed = read(node);
  if (placed === undefined || 'key' in placed.body || 'each' in placed.body) return undefined;
  return { [placed.name]: { ...placed.body, key } };
}

/** One sortable list, or nothing when it cannot be read with certainty. */
function sortable(body: JsonObject, lists: Map<string, string[]>): JsonObject | undefined {
  const children = body['children'];
  if (!Array.isArray(children)) return undefined;
  const paths = children.map(child => {
    const placed = read(child);
    const keys = placed === undefined ? [] : Object.keys(placed.body);
    return placed?.name === 'text' && keys.length === 1 && keys[0] === 'text' ? contentPath(placed.body['text']) : undefined;
  });
  const found = oneBase(paths);
  if (found === undefined || !note(lists, found)) return undefined;
  const { children: _children, ...rest } = body;
  return { ...rest, entries: `@content.${found.base}.entries` };
}

/** One set of tabs, or nothing when it cannot be read with certainty. */
function tabs(body: JsonObject, lists: Map<string, string[]>): JsonObject | undefined {
  const children = body['children'];
  if (!Array.isArray(children)) return undefined;
  const read_ = children.map(read);
  if (read_.some(one => one?.name !== 'disclosure' || Object.keys(one.body).some(key => key !== 'summary' && key !== 'children'))) return undefined;
  const found = oneBase(read_.map(one => contentPath(one?.body['summary'])));
  if (found === undefined) return undefined;
  const panels: Json[] = [];
  for (const [index, one] of read_.entries()) {
    const inside = one?.body['children'];
    for (const child of Array.isArray(inside) ? inside : []) {
      const placed = keyed(child, found.leaves[index] ?? '');
      if (placed === undefined) return undefined;
      panels.push(placed);
    }
  }
  const { children: _children, selected, ...rest } = body;
  let chosen: string | undefined;
  if (selected !== undefined) {
    if (typeof selected !== 'number' || !Number.isInteger(selected)) return undefined;
    chosen = found.leaves[selected - 1] ?? found.leaves[0];
  }
  if (!note(lists, found)) return undefined;
  return { ...rest, tabs: `@content.${found.base}.entries`, ...(chosen === undefined ? {} : { selected: chosen }), ...(panels.length === 0 ? {} : { children: panels }) };
}

/** Notes a list to write in the content. Two uses may share one only when they list the same words in the same order. */
function note(lists: Map<string, string[]>, found: { base: string; leaves: string[] }): boolean {
  const there = lists.get(found.base);
  if (there !== undefined) return there.join() === found.leaves.join();
  lists.set(found.base, found.leaves);
  return true;
}

/** The object at a dotted path inside a value, made where `make` is set. */
function at(root: Json, path: string, make = false): JsonObject | undefined {
  let here: Json = root;
  for (const part of path.split('.')) {
    if (!isObject(here)) return undefined;
    if (!isObject(here[part])) {
      if (!make) return undefined;
      here[part] = {};
    }
    here = here[part];
  }
  return isObject(here) ? here : undefined;
}

/** Turns every sortable list and set of tabs on one page that takes a slot of blocks, and moves their words into lists. */
export function slotsToEntries(page: Json, content: Readonly<Record<string, Json>>, where = 'page'): EntriesResult {
  let changed = 0;
  const skipped: string[] = [];
  const lists = new Map<string, string[]>();
  const draft = structuredClone(page);
  const words = structuredClone(content) as Record<string, Json>;
  const visit = (node: Json, place: string): Json => {
    if (Array.isArray(node)) return node.map((one, index) => visit(one, `${place}[${index}]`));
    if (!isObject(node)) return node;
    const out: JsonObject = {};
    for (const [key, value] of Object.entries(node)) out[key] = visit(value, `${place}.${key}`);
    const placed = Object.keys(out).length === 1 ? read(out) : undefined;
    if (placed === undefined || (placed.name !== 'sortable-list' && placed.name !== 'tabs') || !Array.isArray(placed.body['children'])) return out;
    // A set of tabs already given its tabs, or a list already given its entries, is left as it is.
    if ('tabs' in placed.body || 'entries' in placed.body) return out;
    const before = new Map(lists);
    const next = placed.name === 'tabs' ? tabs(placed.body, lists) : sortable(placed.body, lists);
    // Words the list cannot find in every language leave the use alone.
    const missing = next === undefined ? [] : [...lists].filter(([base]) => !before.has(base)).flatMap(([base, leaves]) => Object.values(words).filter(file => leaves.some(leaf => typeof at(file, base)?.[leaf] !== 'string')));
    if (next === undefined || missing.length > 0) {
      for (const base of lists.keys()) if (!before.has(base)) lists.delete(base);
      skipped.push(`${place}.${placed.name}`);
      return out;
    }
    changed += 1;
    return { [placed.name]: next };
  };
  const composition = isObject(draft) ? visit(draft['composition'], `${where}.composition`) : undefined;
  if (changed === 0 || !isObject(draft)) return { page, content, changed: 0, skipped };
  draft['composition'] = composition;
  const shape = isObject(draft['content']) ? draft['content']['shape'] : undefined;
  const still = JSON.stringify(composition);
  for (const [base, leaves] of lists) {
    for (const file of Object.values(words)) {
      const holder = at(file, base);
      if (holder === undefined) continue;
      holder['entries'] = leaves.map(key => ({ key, label: holder[key] }));
    }
    const shaped = at(shape, base, true);
    if (shaped !== undefined) shaped['entries'] = [{ key: 'string', label: 'string' }];
    // A field no longer read on the page goes, from the shape and from every language.
    for (const leaf of leaves) {
      if (still.includes(`"@content.${base}.${leaf}"`)) continue;
      if (shaped !== undefined) delete shaped[leaf];
      for (const file of Object.values(words)) delete at(file, base)?.[leaf];
    }
  }
  return { page: draft, content: words, changed, skipped };
}
