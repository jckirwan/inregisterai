/**
 * A codemod over a definition (0057): every use of `sidebar` that gives a flat list of headings and links becomes a list of
 * `sidebar-group` uses, one per heading, each holding the links after it. The composed sidebar draws each group as a list
 * named by its heading; nothing on a page is moved by script, so a framework that owns the links keeps them.
 *
 * It reads and writes cards as they sit in their files, in the shorthand or the long form, and changes nothing else. A heading
 * keeps its words and its rank. Links before the first heading make a group with no heading. A use it cannot read with
 * certainty (an `each`, an outlet, or a block other than a heading or a link) is left alone and named in `skipped`.
 */
type Json = unknown;
type JsonObject = Record<string, Json>;

const isObject = (value: Json): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the codemod did to one file's card. */
export interface SidebarGroupsResult {
  readonly card: Json;
  readonly changed: number;
  readonly skipped: readonly string[];
}

/** The one name and body of a placed block in the shorthand, or the long form's `use`, settings and words merged. */
function read(node: Json): { name: string; body: JsonObject; long: boolean } | undefined {
  if (!isObject(node)) return undefined;
  if (typeof node['use'] === 'string') return { name: node['use'], body: { ...(isObject(node['props']) ? node['props'] : {}), ...(isObject(node['text']) ? node['text'] : {}) }, long: true };
  const keys = Object.keys(node);
  const name = keys[0];
  if (name === undefined || keys.length !== 1) return undefined;
  const body = node[name];
  return { name, body: isObject(body) ? body : Array.isArray(body) ? { children: body } : {}, long: false };
}

/** Groups one sidebar's flat children, or nothing when one of them is not a plain heading or link. */
export function groupLinks(children: readonly Json[]): Json[] | undefined {
  const groups: Json[] = [];
  let current: { body: JsonObject; links: Json[] } | undefined;
  const close = (): void => {
    if (current !== undefined) groups.push({ 'sidebar-group': { ...current.body, children: current.links } });
    current = undefined;
  };
  for (const child of children) {
    const placed = read(child);
    if (placed === undefined || placed.long) return undefined;
    if (placed.name === 'heading') {
      const { text, rank, ...rest } = placed.body;
      if (Object.keys(rest).length > 0) return undefined;
      close();
      current = { body: { ...(rank === undefined ? {} : { rank }), ...(text === undefined ? {} : { heading: text }) }, links: [] };
    } else if (placed.name === 'link') {
      if ('each' in placed.body || 'when' in placed.body) return undefined;
      current ??= { body: {}, links: [] };
      current.links.push(child);
    } else return undefined;
  }
  close();
  return groups;
}

/** Turns every flat sidebar in a card, wherever it sits. A sidebar already grouped is left as it is. */
export function groupSidebars(card: Json, where = 'card'): SidebarGroupsResult {
  let changed = 0;
  const skipped: string[] = [];
  const visit = (node: Json, at: string): Json => {
    if (Array.isArray(node)) return node.map((one, index) => visit(one, `${at}[${index}]`));
    if (!isObject(node)) return node;
    const out: JsonObject = {};
    for (const [key, value] of Object.entries(node)) out[key] = visit(value, `${at}.${key}`);
    const body = out['sidebar'];
    if (Object.keys(out).length !== 1 || body === undefined) return out;
    const children = isObject(body) ? body['children'] : Array.isArray(body) ? body : undefined;
    if (!Array.isArray(children) || children.every(child => read(child)?.name === 'sidebar-group')) return out;
    const grouped = groupLinks(children);
    if (grouped === undefined) {
      skipped.push(`${at}.sidebar`);
      return out;
    }
    changed += 1;
    return { sidebar: isObject(body) ? { ...body, children: grouped } : grouped };
  };
  return { card: visit(card, where), changed, skipped };
}
