/**
 * `migrate upgrade`: moves a definition written for an older release to what today's check asks for.
 * It changes only what has one right answer, and lists the rest with where and why.
 *
 * - IR144, a list that repeats with no key (0053): a `key` is added where each item has an obvious id field (`id`, then `key`,
 *   `uuid` or `slug`), or where the items are plain words or numbers, which are their own key. The item's shape is read from the
 *   props of the card, the content shape of the page, or what the call it is read from returns.
 * - IR714, an atom that does not name its control (0053): the control is named when the atom's web code makes exactly one element
 *   with `createElement`. A card above atom level that names a control has it taken off.
 * - The close-button and icon-button atoms became the button atom, and hidden-text the text atom (release 0.8): a use of
 *   close-button or icon-button becomes a `button` with the same settings and `iconframe` `square` (with the close icon) or
 *   `padded`, and a use of hidden-text a `text` with `unseen`, unless the definition has its own card of that name. A close
 *   button that says nothing about a press is listed, since it no longer closes the dialog round it.
 * - The tag draws no remove button (release 0.8): a tag with a remove label or a remove action is listed, with the removable-tag recipe.
 * - A variant of a set that says `as` is asked for as `<as>.<name>` (0070): a use of a bare name is rewritten where one such
 *   set gives it, and no set with bare names does. The sets the product ships are known by their `registerFrom` folder. A bound
 *   variant, and a name two sets give, are listed.
 * - The image draws no link (release 0.8, #324): an image with `fullsize` becomes the linked-image recipe when the site
 *   registers it and every setting on the use is one the recipe takes; any other image with `fullsize`, `opens` or
 *   `newwindowlabel` is listed, with the recipe or an outside-link holding the image.
 * - Levels are atom, block and page (0066, IR177): `molecule`, `organism` and `template` become `block`. Atoms kept in the old
 *   `blocks/` folder are listed, to be moved to `atoms/`.
 * - A call with `changes` says where its answer's version is, and so does an action that marks such a call old (0148, IR687,
 *   IR688, IR689). Each that does not is listed. Nothing is written: only the backend can send a version.
 *
 * Each rule that refuses old definitions says in its record whether `upgrade` handles it.
 */
type Json = unknown;
type JsonObject = Record<string, Json>;
const isObject = (value: Json): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/** One file of a definition by its path from the definition, as parsed JSON. */
export type JsonFiles = Map<string, Json>;

export interface UpgradeResult {
  /** The files that changed, with their new contents. */
  readonly changed: JsonFiles;
  /** One line for each change made. */
  readonly done: readonly string[];
  /** One line for each place that needs a person, with the reason. */
  readonly left: readonly string[];
}

// ---- reading a shape -----------------------------------------------------------------------------------------

const SCALARS = new Set(['string', 'number', 'integer']);
const ID_FIELDS = ['id', 'key', 'uuid', 'slug'];

/** The shape of one field of an object shape, in the shorthand (`name?`) or the long form (`properties`). */
function field(schema: Json, name: string): Json {
  if (!isObject(schema)) return undefined;
  const properties = schema['properties'];
  if (isObject(properties)) return properties[name] ?? properties[`${name}?`];
  return schema[name] ?? schema[`${name}?`];
}

/** What a list holds, or undefined when the shape is not a list. */
function itemOf(schema: Json): Json {
  if (Array.isArray(schema)) return schema.length === 1 ? schema[0] : undefined;
  if (isObject(schema) && schema['type'] === 'array') return schema['items'];
  return undefined;
}

const scalar = (schema: Json): boolean => typeof schema === 'string' ? SCALARS.has(schema) : isObject(schema) && typeof schema['type'] === 'string' && SCALARS.has(schema['type']);

/** The key for an item of this shape, as the path after the item's name (`.id`, or nothing), or why there is none. */
function keyFor(item: Json): { suffix: string } | { why: string } {
  if (scalar(item)) return { suffix: '' };
  if (!isObject(item)) return { why: 'the shape of its items is not known' };
  const name = ID_FIELDS.find(one => scalar(field(item, one)));
  return name === undefined ? { why: `its items have no id field (${ID_FIELDS.join(', ')})` } : { suffix: `.${name}` };
}

interface Scope {
  readonly props: Json;
  readonly content: Json;
  readonly data: Readonly<Record<string, Json>>;
  readonly aliases: Readonly<Record<string, Json>>;
}

/** The shape at a dotted path such as `props.plan.features`, or undefined when it cannot be followed. */
function shapeAt(path: string, scope: Scope): Json {
  const [first, ...rest] = path.split('.');
  let shape: Json;
  if (first === 'props') shape = { properties: scope.props };
  else if (first === 'content') shape = scope.content;
  else if (first === 'data') {
    const name = rest.shift();
    shape = name === undefined ? undefined : scope.data[name];
  } else shape = first === undefined ? undefined : scope.aliases[first];
  for (const part of rest) {
    shape = field(shape, part);
    if (shape === undefined) return undefined;
  }
  return shape;
}

/** What a node says it repeats over: the path and the item's name, and whether it was written in the shorthand. */
function eachOf(node: JsonObject): { path: string; as: string; short: boolean } | undefined {
  const each = node['each'];
  if (typeof each === 'string') {
    const m = /^@([\w.]+)\s+as\s+(\w+)$/.exec(each) ?? (typeof node['as'] === 'string' ? /^@([\w.]+)$/.exec(each) : null);
    if (m !== null) return { path: m[1] ?? '', as: m[2] ?? (node['as'] as string), short: true };
  } else if (isObject(each) && typeof each['$bind'] === 'string' && typeof node['as'] === 'string') return { path: each['$bind'], as: node['as'], short: false };
  return undefined;
}

/** The same object with `key` put straight after `each`, so the file still reads in the order it was written. */
function withKey(node: JsonObject, key: Json): JsonObject {
  const out: JsonObject = {};
  for (const [name, value] of Object.entries(node)) {
    out[name] = value;
    if (name === 'each') out['key'] = key;
  }
  return out;
}

// ---- the rules --------------------------------------------------------------------------------------------------

/** Adds a key to every repeated node in a card that has none, where it is certain. */
function addKeys(file: string, card: JsonObject, returns: (call: string) => Json): { card: Json; done: string[]; left: string[] } {
  const done: string[] = [];
  const left: string[] = [];
  const content = isObject(card['content']) ? card['content']['shape'] : undefined;
  const data: Record<string, Json> = {};
  if (isObject(card['data'])) for (const [name, one] of Object.entries(card['data'])) if (isObject(one) && typeof one['call'] === 'string') data[name] = returns(one['call']);
  const walk = (value: Json, aliases: Readonly<Record<string, Json>>): Json => {
    if (Array.isArray(value)) return value.map(one => walk(one, aliases));
    if (!isObject(value)) return value;
    let node: JsonObject = value;
    let inner = aliases;
    const each = eachOf(node);
    if (each !== undefined) {
      const list = shapeAt(each.path, { props: card['props'], content, data, aliases });
      const item = itemOf(list);
      inner = { ...aliases, [each.as]: item };
      if (node['key'] === undefined) {
        const found = list === undefined ? { why: `the shape of "${each.path}" is not known` } : keyFor(item);
        if ('why' in found) left.push(`${file}: "${each.path}" repeats with no key, and ${found.why}. Add "key" beside "each".`);
        else {
          const key = `${each.as}${found.suffix}`;
          node = withKey(node, each.short ? `@${key}` : { $bind: key });
          done.push(`${file}: key @${key} added to the list over ${each.path}`);
        }
      }
    }
    const out: JsonObject = {};
    for (const [name, one] of Object.entries(node)) out[name] = name === 'each' || name === 'key' ? one : walk(one, inner);
    return out;
  };
  const result: JsonObject = { ...card };
  for (const part of ['composition', 'children', 'otherwise']) if (card[part] !== undefined) result[part] = walk(card[part], {});
  return { card: result, done, left };
}

/** The atom an old atom's use became, and the settings it takes on, by the old atom's name (#289, #309). Each is a drop-in. */
const BECAME: Readonly<Record<string, { readonly atom: string; readonly adds: JsonObject }>> = {
  'close-button': { atom: 'button', adds: { iconframe: 'square', icon: 'close' } },
  'icon-button': { atom: 'button', adds: { iconframe: 'padded' } },
  'hidden-text': { atom: 'text', adds: { unseen: true } },
};
/** What a use of the linked-image recipe takes, besides `fullsize`, which it means (#324). */
const LINKED_IMAGE_TAKES = new Set(['name', 'opens', 'newwindowlabel', 'fit', 'ratio', 'round', 'width', 'maxheight', 'place', 'each', 'key', 'when']);
const OLD_LEVELS = new Set(['molecule', 'organism', 'template']);

/** A value written out in the card: not a bind, a word or a helper's answer, and not nothing. */
const typed = (value: Json): boolean => typeof value === 'string' && value !== '' && !value.startsWith('@') && !value.startsWith('#');

/** Rewrites each use of an atom that became another atom, and lists what the new release asks a person to decide. */
function renameUses(file: string, card: JsonObject, own: ReadonlySet<string>, linkedImage: boolean): { card: JsonObject; done: string[]; left: string[] } {
  const done: string[] = [];
  const left: string[] = [];
  const walk = (value: Json): Json => {
    if (Array.isArray(value)) return value.map(walk);
    if (!isObject(value)) return value;
    const names = Object.keys(value);
    const name = names[0];
    if (names.length === 1 && name !== undefined && isObject(value[name])) {
      const use = value[name];
      const became = BECAME[name];
      if (became !== undefined && !own.has(name)) {
        done.push(`${file}: ${name} is now ${became.atom} with ${Object.entries(became.adds).map(([key, one]) => `${key} ${String(one)}`).join(', ')}`);
        if (name === 'close-button' && use['on press'] === undefined) left.push(`${file}: a close button says nothing about a press. It no longer closes the dialog round it. Add "on press", such as { "close": "window" }.`);
        return { [became.atom]: { ...became.adds, ...walkUse(use) } };
      }
      if (name === 'image' && (use['fullsize'] !== undefined || use['opens'] !== undefined || use['newwindowlabel'] !== undefined)) {
        const { fullsize, ...rest } = use;
        const fits = fullsize === true && typeof use['name'] === 'string' && Object.keys(rest).every(key => LINKED_IMAGE_TAKES.has(key));
        if (linkedImage && fits) {
          done.push(`${file}: an image with fullsize is now the linked-image recipe`);
          return { 'linked-image': walkUse(rest) };
        }
        left.push(`${file}: an image with fullsize, opens or newwindowlabel. The image no longer draws a link. ${fits ? 'Register the linked-image recipe and use it with the same settings' : 'Use the linked-image recipe for a registered picture, or put the image inside an outside-link whose href is the picture\'s file'}, as the check's fix for IR105 says.`);
      }
      // A tag with a typed tone and no fill never drew its wash, and the two are now refused together (0184). A bound tone
      // may hold nothing, and the wash is drawn then, so both are kept and a person is told.
      if (name === 'tag' && !own.has(name) && use['tone'] !== undefined && use['wash'] !== undefined && use['fill'] === undefined && use['removelabel'] === undefined && use['on remove'] === undefined && use['tap'] === undefined) {
        if (typed(use['tone'])) {
          const { wash: _wash, ...rest } = use;
          done.push(`${file}: a tag with a tone no longer takes wash, which it never drew`);
          return { tag: walkUse(rest) };
        }
        left.push(`${file}: a tag with a bound tone and a wash. The wash is drawn when the tone holds nothing, so both are kept. The check takes them only when both can never hold a value, such as two "match" binds on one value with an empty other side; otherwise use two tags, one with the tone and one with the wash, each with its own "when".`);
      }
      if (name === 'tag' && (use['removelabel'] !== undefined || use['on remove'] !== undefined || use['tap'] !== undefined)) left.push(`${file}: a tag with a remove button. The tag no longer draws one. Register the removable-tag recipe and use it, with "label", "removelabel" and "on remove".`);
    }
    return walkUse(value);
  };
  const walkUse = (value: JsonObject): JsonObject => Object.fromEntries(Object.entries(value).map(([key, one]) => [key, walk(one)]));
  const result: JsonObject = { ...card };
  for (const part of ['composition', 'children', 'otherwise']) if (card[part] !== undefined) result[part] = walk(card[part]);
  return { card: done.length === 0 ? card : result, done, left };
}

/**
 * The variant sets the product ships, by card name: the recipe folder that holds each, its block and the names it gives (0070).
 * Each asks for them within its library's name, or `ir` for the product's own looks: the first word of its own name.
 * Before 0070 they were bare. A test holds this to
 * the recipes' own cards.
 */
export const SHIPPED_LOOKS: Readonly<Record<string, { readonly recipe: string; readonly block: string; readonly names: readonly string[] }>> = {
  'mui-avatar-variants': { recipe: 'mui-avatar-variants', block: 'avatar', names: ['circular', 'rounded', 'square'] },
  'mui-button-variants': { recipe: 'mui-button-variants', block: 'button', names: ['text', 'outlined', 'contained'] },
  'mui-chip-variants': { recipe: 'mui-chip-variants', block: 'tag', names: ['filled', 'outlined'] },
  'mui-control-variants': { recipe: 'mui-control-variants', block: 'checkbox', names: ['standard'] },
  'mui-radio-variants': { recipe: 'mui-control-variants', block: 'radio', names: ['standard'] },
  'mui-switch-variants': { recipe: 'mui-control-variants', block: 'switch', names: ['standard'] },
  'mui-field-variants': { recipe: 'mui-field-variants', block: 'text-field', names: ['outlined', 'filled', 'standard', 'small'] },
  'mui-text-variants': { recipe: 'mui-text-variants', block: 'text', names: ['body1', 'body2', 'caption', 'subtitle1', 'subtitle2', 'overline'] },
  'shadcn-badge-variants': { recipe: 'shadcn-badge-variants', block: 'badge', names: ['secondary', 'destructive', 'outline'] },
  'shadcn-button-variants': { recipe: 'shadcn-button-variants', block: 'button', names: ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] },
  'shadcn-card-variants': { recipe: 'shadcn-card-variants', block: 'card', names: ['panel'] },
  'shadcn-control-variants': { recipe: 'shadcn-control-variants', block: 'checkbox', names: ['labelled'] },
  'shadcn-heading-variants': { recipe: 'shadcn-heading-variants', block: 'heading', names: ['h1', 'h2', 'h3', 'h4'] },
  'shadcn-radio-variants': { recipe: 'shadcn-control-variants', block: 'radio', names: ['labelled'] },
  'shadcn-switch-variants': { recipe: 'shadcn-control-variants', block: 'switch', names: ['labelled'] },
  'shadcn-field-variants': { recipe: 'shadcn-field-variants', block: 'text-field', names: ['tight'] },
  'shadcn-text-variants': { recipe: 'shadcn-text-variants', block: 'text', names: ['lead', 'large', 'small', 'muted'] },
  'shadcn-toggle-variants': { recipe: 'shadcn-toggle-variants', block: 'toggle-button', names: ['ghost'] },
  'ir-amount-variants': { recipe: 'ir-amount-variants', block: 'amount', names: ['stat', 'total', 'quiet'] },
  'ir-date-time-variants': { recipe: 'ir-date-time-variants', block: 'date-time', names: ['stamp', 'strong'] },
  'ir-divider-variants': { recipe: 'ir-divider-variants', block: 'divider', names: ['accent', 'strong'] },
  'ir-image-variants': { recipe: 'ir-image-variants', block: 'image', names: ['rounded', 'circle', 'thumb', 'framed'] },
  'ir-quote-variants': { recipe: 'ir-quote-variants', block: 'quote', names: ['pull', 'aside'] },
  'ir-rich-text-variants': { recipe: 'ir-rich-text-variants', block: 'rich-text', names: ['article', 'fine-print'] },
  'ir-stack-variants': { recipe: 'ir-stack-variants', block: 'stack', names: ['panel', 'inverse', 'floating'] },
  'ir-ratio-box-variants': { recipe: 'ir-video-variants', block: 'ratio-box', names: ['rounded', 'tile', 'upright'] },
  'ir-video-variants': { recipe: 'ir-video-variants', block: 'video', names: ['rounded', 'upright'] },
  'mui-bar-variants': { recipe: 'mui-bar-variants', block: 'bar', names: ['regular', 'dense'] },
  'mui-date-field-variants': { recipe: 'mui-field-variants', block: 'date-field', names: ['outlined', 'filled', 'standard', 'small'] },
  'mui-number-field-variants': { recipe: 'mui-field-variants', block: 'number-field', names: ['outlined', 'filled', 'standard', 'small'] },
  'mui-select-variants': { recipe: 'mui-field-variants', block: 'select', names: ['outlined', 'filled', 'standard', 'small'] },
  'mui-text-area-variants': { recipe: 'mui-field-variants', block: 'text-area', names: ['outlined', 'filled', 'standard'] },
  'mui-time-field-variants': { recipe: 'mui-field-variants', block: 'time-field', names: ['outlined', 'filled', 'standard', 'small'] },
  'mui-icon-variants': { recipe: 'mui-icon-variants', block: 'icon', names: ['action', 'primary', 'secondary', 'error', 'success', 'warning'] },
  'mui-label-variants': { recipe: 'mui-label-variants', block: 'field-label', names: ['form-label'] },
  'mui-link-variants': { recipe: 'mui-link-variants', block: 'link', names: ['body2', 'text-secondary', 'error'] },
  'mui-outside-link-variants': { recipe: 'mui-link-variants', block: 'outside-link', names: ['body2', 'text-secondary', 'error'] },
  'mui-list-variants': { recipe: 'mui-list-variants', block: 'list', names: ['dense'] },
  'mui-overlay-variants': { recipe: 'mui-overlay-variants', block: 'overlay', names: ['dialog', 'full-screen'] },
  'mui-table-variants': { recipe: 'mui-table-variants', block: 'table', names: ['medium', 'small'] },
  'shadcn-label-variants': { recipe: 'shadcn-label-variants', block: 'field-label', names: ['label'] },
  'shadcn-list-variants': { recipe: 'shadcn-list-variants', block: 'list', names: ['list'] },
  'shadcn-overlay-variants': { recipe: 'shadcn-overlay-variants', block: 'overlay', names: ['dialog', 'sheet'] },
  'shadcn-table-variants': { recipe: 'shadcn-table-variants', block: 'table', names: ['table'] },
};

/** One set of looks a definition may pick from: its block, the name it says (or none), and the names it gives. */
interface LookSet {
  readonly block: string;
  readonly as: string | undefined;
  readonly names: readonly string[];
}

/** The sets the definition holds as cards, and the shipped ones it takes through `registerFrom` and does not hold itself. */
function lookSets(files: JsonFiles, from: readonly Json[]): LookSet[] {
  const out: LookSet[] = [];
  const held = new Set<string>();
  for (const card of files.values()) {
    if (!isObject(card) || card['kind'] !== 'variants' || typeof card['block'] !== 'string' || !isObject(card['variants'])) continue;
    if (typeof card['name'] === 'string') held.add(card['name']);
    out.push({ block: card['block'], as: typeof card['as'] === 'string' ? card['as'] : undefined, names: Object.keys(card['variants']) });
  }
  for (const [name, set] of Object.entries(SHIPPED_LOOKS)) {
    const registered = new RegExp(`(^|/)${set.recipe}/blocks/?$`);
    if (!held.has(name) && from.some(one => typeof one === 'string' && registered.test(one))) out.push({ block: set.block, as: name.split('-')[0], names: set.names });
  }
  return out;
}

/** Rewrites each bare variant name that is now asked for within its set's name (0070), and lists what a person must decide. */
function scopeVariants(file: string, card: JsonObject, sets: readonly LookSet[]): { card: JsonObject; done: string[]; left: string[] } {
  const done: string[] = [];
  const left: string[] = [];
  const renamed = (block: string, settings: JsonObject): JsonObject => {
    const value = settings['variant'];
    const here = sets.filter(set => set.block === block);
    const scoped = here.filter(set => set.as !== undefined);
    if (value === undefined || scoped.length === 0) return settings;
    if (typeof value !== 'string' || value.startsWith('@')) {
      left.push(`${file}: a "${block}" takes its variant from ${typeof value === 'string' ? value : 'a bind'}. Make the value it reads say the set's name too, such as "${scoped[0]?.as}.${scoped[0]?.names[0]}" (0070).`);
      return settings;
    }
    if (here.some(set => set.as === undefined && set.names.includes(value))) return settings;
    const wanted = [...new Set(scoped.filter(set => set.names.includes(value)).map(set => `${set.as}.${value}`))];
    if (wanted.length > 1) left.push(`${file}: a "${block}" asks for the variant "${value}", which several sets give. Choose ${wanted.join(' or ')}.`);
    if (wanted.length !== 1) return settings;
    done.push(`${file}: the variant "${value}" of "${block}" is now "${wanted[0]}" (0070)`);
    return { ...settings, variant: wanted[0] as string };
  };
  const walk = (value: Json): Json => {
    if (Array.isArray(value)) return value.map(walk);
    if (!isObject(value)) return value;
    const names = Object.keys(value);
    const name = names[0];
    let node: JsonObject = value;
    if (names.length === 1 && name !== undefined && isObject(value[name])) node = { [name]: renamed(name, value[name]) };
    else if (typeof value['use'] === 'string' && isObject(value['props'])) node = { ...value, props: renamed(value['use'], value['props']) };
    return Object.fromEntries(Object.entries(node).map(([key, one]) => [key, walk(one)]));
  };
  const result: JsonObject = { ...card };
  for (const part of ['composition', 'children', 'otherwise']) if (card[part] !== undefined) result[part] = walk(card[part]);
  return { card: done.length === 0 ? card : result, done, left };
}

/** The tags a piece of web code makes with `createElement`, once each. */
export function elementsMade(code: string): string[] {
  return [...new Set([...code.matchAll(/createElement\(\s*['"`]([a-z][a-z0-9]*)['"`]/g)].map(m => m[1] ?? ''))];
}

/**
 * Upgrades a definition's files. `readText` gives a file of the definition by its path from the definition, to read an atom's web code.
 * Nothing is written: the changed files come back, and the caller writes them.
 */
/** Is it a number, in the shorthand or in full? */
const isNumber = (schema: Json): boolean => ['integer', 'number'].includes(isObject(schema) ? String(schema['type']) : String(schema));

/** The calls and actions a version has to be added to, and what the backend must send. Only a person can do it. */
function versionsMissing(files: JsonFiles, calls: Json): string[] {
  const left: string[] = [];
  const followed = new Set<string>();
  for (const [name, call] of Object.entries(isObject(calls) ? calls : {})) {
    if (!isObject(call) || !isObject(call['changes'])) continue;
    followed.add(name);
    const version = call['changes']['version'];
    if (typeof version === 'string' && isNumber(field(call['returns'], version))) continue;
    left.push(`contract/calls.json: "${name}" has "changes", and ${version === undefined ? 'no "version" in it' : 'its "version" does not name a number in the answer'} (0148). Have the backend give a whole number that grows with every change at the top of the answer, and send the same number with POST /changed. Then name the field in "changes.version". An answer that is a list must become an object that holds the list.`);
  }
  for (const [file, content] of files) {
    const actions = isObject(content) ? content['actions'] : undefined;
    if (!file.startsWith('state/') || !isObject(actions)) continue;
    for (const [name, action] of Object.entries(actions)) {
      if (!isObject(action) || typeof action['call'] !== 'string' || action['version'] !== undefined) continue;
      const call = isObject(calls) ? calls[action['call']] : undefined;
      if (isObject(call) && (call['reads'] === true || (isObject(call['backend']) && call['backend']['method'] === 'GET'))) continue;
      const old = Array.isArray(action['invalidates']) ? action['invalidates'].filter(one => typeof one === 'string' && followed.has(one)) : [];
      if (old.length > 0) left.push(`${file}: the action "${name}" marks ${old.map(one => `"${one}"`).join(', ')} old and gives no "version" (0148). Have the write answer with the version its change made, or a list with one for each entry it changed. Then name that field in "version".`);
    }
  }
  return left;
}

export function upgradeDefinition(files: JsonFiles, readText: (path: string) => string | undefined): UpgradeResult {
  const changed: JsonFiles = new Map();
  const done: string[] = [];
  const left: string[] = [];
  const calls = files.get('contract/calls.json');
  const returns = (call: string): Json => (isObject(calls) && isObject(calls[call]) ? calls[call]['returns'] : undefined);
  const config = files.get('inregister.json');
  const from = isObject(config) && Array.isArray(config['registerFrom']) ? config['registerFrom'] : [];
  const own = new Set([...files.values()].flatMap(one => (isObject(one) && typeof one['name'] === 'string' ? [one['name']] : [])));
  const linkedImage = own.has('linked-image') || from.some(one => typeof one === 'string' && /(^|\/)linked-image\/blocks\/?$/.test(one));
  const sets = lookSets(files, from);
  const oldFolder = [...files].filter(([file, one]) => file.startsWith('blocks/') && isObject(one) && one['level'] === 'atom').map(([file]) => file);
  if (oldFolder.length > 0) left.push(`blocks/: ${oldFolder.length} atom${oldFolder.length === 1 ? ' is' : 's are'} in the old folder (IR177). Move the folder to atoms/, and the web paths in each card with it.`);
  left.push(...versionsMissing(files, calls));
  for (const [file, content] of [...files].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!isObject(content) || typeof content['name'] !== 'string') continue;
    let card: JsonObject = content;
    if (typeof card['level'] === 'string' && OLD_LEVELS.has(card['level'])) {
      done.push(`${file}: level "${card['level']}" is now "block" (0066)`);
      card = { ...card, level: 'block' };
    }
    if (content['composition'] !== undefined) {
      const uses = renameUses(file, card, own, linkedImage);
      card = uses.card;
      done.push(...uses.done);
      left.push(...uses.left);
      const looks = scopeVariants(file, card, sets);
      card = looks.card;
      done.push(...looks.done);
      left.push(...looks.left);
      const result = addKeys(file, card, returns);
      if (result.done.length > 0) {
        card = result.card as JsonObject;
        done.push(...result.done);
      }
      left.push(...result.left);
    }
    if (card['level'] === 'atom' && card['control'] === undefined) {
      const web = isObject(card['targets']) ? card['targets']['web'] : undefined;
      const code = typeof web === 'string' ? readText(`${file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : ''}${web}`) : undefined;
      const made = code === undefined ? [] : elementsMade(code);
      if (made.length === 1) {
        card = { ...card, control: made[0] };
        done.push(`${file}: control "${made[0]}" named, the one element its code makes`);
      } else left.push(`${file}: "${card['name']}" does not name its control, and ${code === undefined ? 'its web code could not be read' : made.length === 0 ? 'its code makes no element it can see (it may draw on its own element: "self")' : `its code makes several elements (${made.join(', ')})`}. Add "control".`);
    } else if (card['level'] !== 'atom' && (card['control'] !== undefined || card['remakes'] !== undefined) && typeof card['level'] === 'string') {
      const { control: _control, remakes: _remakes, ...rest } = card;
      card = rest;
      done.push(`${file}: "control" taken off, since only an atom names its control`);
    }
    if (card !== content) changed.set(file, card);
  }
  return { changed, done, left };
}
