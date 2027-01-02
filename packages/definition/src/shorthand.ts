/**
 * The shorthand: a shorter way to write a card, read by the loader and turned into the long form before anything else
 * sees it. The check, `generate`, the runtime and the server drawer only ever meet the long form.
 *
 * Values
 *   "@plan.name"                                    { "$bind": "plan.name" }
 *   "#bio.title"                                    { "$word": "bio.title" }
 *   { "@plan.id": "equals", "to": "@props.chosen" }   a bind passed through the helper "equals", with its args
 *   "@order.total as money"                         a bind shown by the formatter "money", in the page's language and region (0067)
 *   { "@order.total as money": { "currency": "@order.currency" } }   the same, with what the formatter is handed
 *   { "#team.count": { "count": "@people.length" } }  a word with its blanks filled; "select" sits beside it
 *   "\@name"                                        the plain text "@name". The same for "#" and "\".
 *
 * Placed blocks
 *   { "heading": { "rank": 2, "text": "#bio.title" } }    settings and words side by side: the card says which is which
 *   { "stack": [ ... ] }                                  a block with one slot and nothing else takes its children directly
 *   "children"                                            the one slot of a block; a block with several names each slot
 *   "slot end": [ ... ]                                   the slot "end" of a block that also has a setting called "end" (0251)
 *   "each": "@content.shows as show", "when": "@show.link", "otherwise": [ ... ], "on press": "plans.choose",
 *   "on change": { "pressKit.pickPhoto": { "photo": "@event.value" } }, { "outlet": "body" }
 *   { "outlet": "panels", "pick": "@tab.key" }           inside an each: only the blocks the page keyed to that item (0057)
 *   "on press": { "set": { "local.editing": true } }      sets a value the composition holds itself (0053)
 *   "on press": { "raise": "saved" }                      raises the composition's own event, listed on its card
 *   "on press": { "open": "edit" }, { "close": "edit" }   asks the overlay stack to open or close the overlay with that handle
 *   "on press": ["team.save", { "close": "edit" }]         several steps, run in order
 *   "handle": "title"                                     names the part, so "@handle.title" gives its id (0053)
 *   "close.tap": "roomy"                                  sets "tap" on the part of the used composition named "close" (0053)
 *   "behaviours": ["dismiss", { "trap-focus": { "active": "@props.open" } }]
 *                                                         behaviours on the atom, in the order they run (0053)
 *
 * Shapes
 *   "string", "number", "integer", "boolean", "object", "array", "string:route"
 *   "rich-text", "picture"                                a named shape, fixed by the product (shapes.ts): the same as its tree spelled out
 *   "small | regular | large"                             one of these values
 *   ["string"]                                            a list
 *   { "title": "string", "coverWidth?": "number" }        an object. "?" marks a field that may be left out
 *   { "[key]": "number" }                               a map: any names, each with this shape. Fields named beside it are allowed too
 *   A field called type, enum, properties, items or required is written with "!" or "?": { "type!": "string" }.
 *   An object with one of those five words as a bare key is the long form, and is left exactly as it is.
 *
 * The long form is still accepted everywhere, and the two can be mixed in one file. `shorten` only writes the short
 * form where turning it back gives exactly what it started from. Anything else it leaves long.
 */
import { ownValue } from './own.ts';
import type { ActionRef, BehaviourUse, Bind, BlockCard, CompositionNode, EnterOn, MotionStep, MotionPace, MotionEase, MotionDelay, Reveal, OnRef, OnSteps, Schema } from './types.ts';
import { ENTER_ONS, MOTION_STEPS, MOTION_PACES, MOTION_EASES, MOTION_DELAYS, REVEALS, STEP_TIMING, isActionRef, isBind, isWordRef } from './types.ts';
import { hasSlot } from './registry.ts';
import { NAMED_SHAPES, namedShape } from './shapes.ts';

type Json = unknown;
type JsonObject = Record<string, Json>;

/** The cards a placed block is read against, by name. Only the names of settings, words and slots are used. */
export type CardIndex = Readonly<Record<string, Pick<BlockCard, 'props' | 'text' | 'slots'> | undefined>>;

const TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array', 'file'] as const;
type TypeName = (typeof TYPES)[number];
/** A bare key with one of these names marks an object as a long-form shape. */
const STRUCTURAL = ['type', 'enum', 'properties', 'items', 'required'] as const;
/** Every key a long-form shape may have. An object with any other key names fields, one of which may be called `type`. */
const SCHEMA_KEYS: ReadonlySet<string> = new Set([...STRUCTURAL, 'values', 'description', 'format', 'scale', 'extra', 'responsive']);
/** The end of a scale's short form for a setting that may change at each screen size: `scale:space per screen`. */
const PER_SCREEN = ' per screen';
/** In a short shape, the key that stands for every other field name: `{ "[key]": "number" }` is a map from names to numbers. */
const MAP_KEY = '[key]';
/** A key that sets a setting on a handled part of the composition a node uses: `<handle>.<setting>`, such as `close.tap` (0053). */
const REACH = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
/** A value shown by a named formatter (0067): `@order.total as money`. */
const SHOWN_AS = /^@(\S+) as (\S+)$/;
/** Keys of a placed block that are never a setting, a word or a slot. */
export const RESERVED = ['each', 'as', 'key', 'when', 'otherwise', 'container', 'enter', 'enterOn', 'stagger', 'window', 'leave', 'pace', 'ease', 'delay', 'keepmounted', 'focusfirst', 'reveal', 'print', 'screens', 'part', 'handle', 'behaviours', 'children'] as const;

/**
 * The slot `children` fills: a block's only slot, or the only one that is not a field's end. So a select's options stay its
 * `children` beside its `start` and `end` (0172).
 */
export function mainSlot(slots: readonly string[]): string | undefined {
  const main = slots.length === 1 ? slots : slots.filter(slot => slot !== 'start' && slot !== 'end');
  return main.length === 1 ? main[0] : undefined;
}

const isObject = (value: Json): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTypeName = (value: string): value is TypeName => (TYPES as readonly string[]).includes(value);
const isStructural = (key: string): boolean => (STRUCTURAL as readonly string[]).includes(key);
/** Before a slot's name, where a setting or a word of the same block has the name too (0251). */
const SLOT = 'slot ';
const isReserved = (key: string): boolean => (RESERVED as readonly string[]).includes(key) || key.startsWith('on ') || key.startsWith(SLOT);
const startsWithSigil = (text: string): boolean => text.startsWith('@') || text.startsWith('#') || text.startsWith('\\');

/** True when two pieces of plain data hold the same things. The order of an object's keys does not matter. */
export function sameData(one: Json, two: Json): boolean {
  if (one === two) return true;
  if (Array.isArray(one) || Array.isArray(two)) {
    return Array.isArray(one) && Array.isArray(two) && one.length === two.length && one.every((item, index) => sameData(item, two[index]));
  }
  if (!isObject(one) || !isObject(two)) return false;
  const keys = Object.keys(one);
  return keys.length === Object.keys(two).length && keys.every(key => Object.hasOwn(two, key) && sameData(ownValue(one, key), ownValue(two, key)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Values: binds, words and literals
// ---------------------------------------------------------------------------------------------------------------------

/** Turns a short value into the long form. A long-form bind or word is returned exactly as it is. */
export function expandValue(value: Json): Json {
  if (typeof value === 'string') {
    if (value.startsWith('@')) {
      const shown = SHOWN_AS.exec(value);
      return shown === null ? { $bind: value.slice(1) } : { $bind: shown[1] as string, as: shown[2] as string };
    }
    if (value.startsWith('#')) return { $word: value.slice(1) };
    if (value.startsWith('\\')) return value.slice(1);
    return value;
  }
  if (Array.isArray(value)) return value.map(expandValue);
  if (!isObject(value)) return value;
  if (isBind(value) || isWordRef(value)) return value;

  const keys = Object.keys(value);
  // `{ "@order.total as money": { "currency": "@order.currency" } }`: a value shown by a formatter, with what it is handed (0067).
  const shownKey = keys.length === 1 ? SHOWN_AS.exec(keys[0] as string) : null;
  if (shownKey !== null && isObject(ownValue(value, shownKey[0]))) {
    const args = Object.fromEntries(Object.entries(ownValue(value, shownKey[0]) as JsonObject).map(([name, arg]) => [name, expandValue(arg)]));
    return { $bind: shownKey[1] as string, as: shownKey[2] as string, ...(Object.keys(args).length === 0 ? {} : { args }) };
  }
  const bindKey = keys.find(key => key.startsWith('@'));
  if (bindKey !== undefined && typeof ownValue(value, bindKey) === 'string') {
    const args = Object.fromEntries(keys.filter(key => key !== bindKey).map(key => [key, expandValue(ownValue(value, key))]));
    return { $bind: bindKey.slice(1), via: ownValue(value, bindKey), ...(Object.keys(args).length === 0 ? {} : { args }) };
  }
  const wordKey = keys.find(key => key.startsWith('#'));
  if (wordKey !== undefined && isObject(ownValue(value, wordKey)) && keys.every(key => key === wordKey || key === 'select')) {
    const values = Object.fromEntries(Object.entries(ownValue(value, wordKey) as JsonObject).map(([name, blank]) => [name, expandValue(blank)]));
    return {
      $word: wordKey.slice(1),
      ...('select' in value ? { select: expandValue(value['select']) } : {}),
      ...(Object.keys(values).length === 0 ? {} : { values }),
    };
  }
  return Object.fromEntries(keys.map(key => [key.startsWith('\\') ? key.slice(1) : key, expandValue(ownValue(value, key))]));
}

function shortValue(value: Json): Json {
  if (typeof value === 'string') return startsWithSigil(value) ? `\\${value}` : value;
  if (Array.isArray(value)) return value.map(shortenValue);
  if (!isObject(value)) return value;
  if (isBind(value)) {
    const { $bind, via, as, args, ...rest } = value as JsonObject;
    if (Object.keys(rest).length > 0) return value;
    if (as !== undefined) {
      // Only a formatter name and a path with no spaces read back the same; anything else stays long.
      if (via !== undefined || typeof as !== 'string' || !/^\S+$/.test(as) || !/^\S+$/.test(String($bind)) || (args !== undefined && !isObject(args))) return value;
      const shown = `@${String($bind)} as ${as}`;
      return args === undefined ? shown : { [shown]: Object.fromEntries(Object.entries(args).map(([name, arg]) => [name, shortenValue(arg)])) };
    }
    if (via === undefined && args === undefined) return `@${String($bind)}`;
    if (typeof via !== 'string' || (args !== undefined && !isObject(args))) return value;
    return { [`@${String($bind)}`]: via, ...Object.fromEntries(Object.entries(args ?? {}).map(([name, arg]) => [name, shortenValue(arg)])) };
  }
  if (isWordRef(value)) {
    const { $word, select, values, ...rest } = value as JsonObject;
    if (Object.keys(rest).length > 0) return value;
    if (select === undefined && values === undefined) return `#${String($word)}`;
    if (values !== undefined && !isObject(values)) return value;
    return {
      [`#${String($word)}`]: Object.fromEntries(Object.entries(values ?? {}).map(([name, blank]) => [name, shortenValue(blank)])),
      ...(select === undefined ? {} : { select: shortenValue(select) }),
    };
  }
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [startsWithSigil(key) ? `\\${key}` : key, shortenValue(inner)]));
}

/** Turns a long value into the short form, where turning it back gives the same value. */
export function shortenValue(value: Json): Json {
  const short = shortValue(value);
  return sameData(expandValue(short), value) ? short : value;
}

// ---------------------------------------------------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------------------------------------------------

/** True for a shape written the long way: an empty object (anything), or one with a bare structural key. */
function isLongShape(value: JsonObject): boolean {
  const keys = Object.keys(value);
  return keys.length === 0 || (keys.some(isStructural) && keys.every(key => SCHEMA_KEYS.has(key)));
}

function enumValue(token: string): string | number | boolean {
  if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
  if (token === 'true') return true;
  if (token === 'false') return false;
  return token;
}

/**
 * Turns a short shape into the long form. A long-form shape is returned exactly as it is.
 * A shape that cannot be read is said in `problems` and read as "anything", so the check can carry on.
 */
export function expandSchema(shape: Json, problems: string[] = [], where = 'shape'): Schema {
  if (typeof shape === 'string') {
    if (isTypeName(shape)) return { type: shape };
    const named = namedShape(shape);
    if (named !== undefined) return named;
    const [type, format, ...more] = shape.split(':');
    if (type === 'scale' && format !== undefined) {
      const [written = '', ...extra] = format.split(' | ');
      // "scale:space per screen" takes a step that may change at each screen size, such as "5 lg:6" (0040).
      const responsive = written.endsWith(PER_SCREEN);
      const name = responsive ? written.slice(0, -PER_SCREEN.length) : written;
      if (/^[a-z][a-z0-9-]*$/.test(name)) return { scale: name, ...(extra.length === 0 ? {} : { extra: extra.map(enumValue) }), ...(responsive ? { responsive: true } : {}) };
    }
    if (type === 'string' && format !== undefined && format !== '' && more.length === 0 && !shape.includes(' ')) return { type: 'string', format } as Schema;
    // "start | center per screen" takes one of them, or one that changes at each screen size, such as "center lg:start" (0102).
    if (shape.includes(' | ')) {
      const responsive = shape.endsWith(PER_SCREEN);
      return { enum: (responsive ? shape.slice(0, -PER_SCREEN.length) : shape).split(' | ').map(enumValue), ...(responsive ? { responsive: true } : {}) };
    }
    problems.push(`${where}: "${shape}" is not a shape. Use string, number, integer, boolean, object, array, file, a named shape (${Object.keys(NAMED_SHAPES).join(', ')}), or a list of values such as "small | large"`);
    return {};
  }
  if (Array.isArray(shape)) {
    if (shape.length === 1) return { type: 'array', items: expandSchema(shape[0], problems, `${where}[]`) };
    problems.push(`${where}: a list is written with one shape inside, such as ["string"]`);
    return {};
  }
  if (!isObject(shape)) {
    problems.push(`${where}: a shape is a word, a list or an object`);
    return {};
  }
  if (isLongShape(shape)) {
    // The most likely slip: a field called "type" written bare, which reads as the long form.
    if (typeof shape['type'] === 'string' && !isTypeName(shape['type'])) {
      problems.push(`${where}: "type" here reads as the long form, and "${shape['type']}" is not a type. For a field called type, write "type!" or "type?"`);
    }
    return shape as Schema;
  }
  const properties: Record<string, Schema> = {};
  const required: string[] = [];
  let values: Schema | undefined;
  for (const [key, inner] of Object.entries(shape)) {
    if (key === MAP_KEY) {
      values = expandSchema(inner, problems, `${where}.${MAP_KEY}`);
      continue;
    }
    const optional = key.endsWith('?');
    const name = optional || key.endsWith('!') ? key.slice(0, -1) : key;
    properties[name] = expandSchema(inner, problems, `${where}.${name}`);
    if (!optional) required.push(name);
  }
  if (values !== undefined && Object.keys(properties).length === 0) return { type: 'object', values };
  return { type: 'object', properties, required, ...(values === undefined ? {} : { values }) };
}

function shortSchema(schema: Schema): Json {
  if (schema.scale !== undefined) return `scale:${[`${schema.scale}${schema.responsive === true ? PER_SCREEN : ''}`, ...(schema.extra ?? []).map(String)].join(' | ')}`;
  const named = Object.keys(NAMED_SHAPES).find(name => sameData(schema, ownValue(NAMED_SHAPES, name)));
  if (named !== undefined) return named;
  const keys = Object.keys(schema).sort().join(',');
  if (keys === 'type' && schema.type !== undefined) return schema.type;
  if (keys === 'format,type' && schema.type === 'string') return `string:${schema.format}`;
  if (keys === 'enum' && schema.enum !== undefined && schema.enum.length > 1) return schema.enum.map(String).join(' | ');
  if (keys === 'enum,responsive' && schema.responsive === true && schema.enum !== undefined && schema.enum.length > 1) return `${schema.enum.map(String).join(' | ')}${PER_SCREEN}`;
  if (keys === 'items,type' && schema.type === 'array' && schema.items !== undefined) return [shortenSchema(schema.items)];
  if (keys === 'type,values' && schema.type === 'object' && schema.values !== undefined) return { [MAP_KEY]: shortenSchema(schema.values) };
  if ((keys === 'properties,required,type' || keys === 'properties,required,type,values') && schema.type === 'object' && schema.properties !== undefined) {
    const required = new Set(schema.required ?? []);
    return {
      ...Object.fromEntries(
        Object.entries(schema.properties).map(([name, inner]) => [required.has(name) ? (isStructural(name) ? `${name}!` : name) : `${name}?`, shortenSchema(inner)]),
      ),
      ...(schema.values === undefined ? {} : { [MAP_KEY]: shortenSchema(schema.values) }),
    };
  }
  return schema;
}

/** A shape with the steps of a scale taken out, because the short form names the scale and the loader puts the steps back. */
function withoutSteps(schema: Schema): Schema {
  const bare: Record<string, unknown> = { ...schema };
  if (schema.scale !== undefined) delete bare['enum'];
  if (schema.properties !== undefined) bare['properties'] = Object.fromEntries(Object.entries(schema.properties).map(([name, inner]) => [name, withoutSteps(inner)]));
  if (schema.items !== undefined) bare['items'] = withoutSteps(schema.items);
  if (schema.values !== undefined) bare['values'] = withoutSteps(schema.values);
  return bare as Schema;
}

/** Turns a long shape into the short form, where turning it back gives the same shape. */
export function shortenSchema(schema: Schema): Json {
  const short = shortSchema(schema);
  return sameData(expandSchema(short), withoutSteps(schema)) ? short : schema;
}

// ---------------------------------------------------------------------------------------------------------------------
// Placed blocks
// ---------------------------------------------------------------------------------------------------------------------

interface Names {
  has(name: string): boolean;
}

/** The names a card takes. Asked for every placed block, so the card is asked and its names are never gathered. Slots that are no list have no names: the check says so (IR184). */
function names(card: CardIndex[string]): { settings: Names; words: Names; slots: readonly string[] } {
  const [settings, words] = [card?.props?.properties ?? {}, card?.text ?? {}];
  return { settings: { has: name => Object.hasOwn(settings, name) }, words: { has: name => Object.hasOwn(words, name) }, slots: Array.isArray(card?.slots) ? card.slots : [] };
}

function expandChildren(children: Json, cards: CardIndex, problems: string[], where: string): readonly CompositionNode[] {
  if (!Array.isArray(children)) {
    problems.push(`${where}: what goes in a slot is a list of placed blocks`);
    return [];
  }
  return children.map((child, index) => expandNode(child, cards, problems, `${where}[${index}]`));
}

/** The words an `on` entry may start with that are not an action: an action's name always has its owner's name and a dot. */
const ON_WORDS = ['set', 'raise', 'open', 'close'] as const;

const expandArgs = (args: JsonObject): Record<string, Json> => Object.fromEntries(Object.entries(args).map(([name, arg]) => [name, expandValue(arg)]));

/**
 * What one event does, in the long form: one step, or a list of steps run in order, each read as one `on` entry. An empty list
 * and a list inside a list are said, and the check refuses them too when they are written long (IR160).
 */
function expandSteps(value: Json, problems: string[], where: string): OnSteps {
  if (!Array.isArray(value)) return expandOn(value, problems, where);
  if (value.length === 0) problems.push(`${where}: a list of steps has at least one step, as ["plans.choose", { "close": "edit" }]`);
  return value.map((step, index) => {
    if (!Array.isArray(step)) return expandOn(step, problems, `${where}[${index}]`);
    problems.push(`${where}[${index}]: a step is one action, set, raise, open or close, never a list`);
    return { action: '' };
  });
}

/**
 * One `on` entry in the long form (0053): `{ "set": { "local.x": "@event.value" } }` sets local values, `{ "raise": "saved" }`
 * or `{ "raise": { "saved": { "name": "@local.name" } } }` raises the composition's event, `{ "open": "edit" }` and
 * `{ "close": "edit" }` ask the overlay stack. Anything else names an action, as before. When the step acts is written beside
 * any of them, `{ "debounce": 300, "books.search": { "words": "@event.value" } }` (0134).
 */
function expandOn(value: Json, problems: string[], where: string): OnRef {
  if (isObject(value) && STEP_TIMING.some(key => Object.hasOwn(value, key))) {
    const entries = Object.entries(value);
    const isTiming = ([key]: [string, unknown]): boolean => (STEP_TIMING as readonly string[]).includes(key);
    return { ...expandOn(Object.fromEntries(entries.filter(entry => !isTiming(entry))), problems, where), ...Object.fromEntries(entries.filter(isTiming)) };
  }
  if (isObject(value) && Object.keys(value).length === 1) {
    const [word, inner] = Object.entries(value)[0] ?? [];
    if (word === 'set' && isObject(inner)) return { set: expandArgs(inner) };
    if (word === 'raise' && typeof inner === 'string') return { raise: inner };
    if (word === 'raise' && isObject(inner) && Object.keys(inner).length === 1) {
      const [event, args] = Object.entries(inner)[0] ?? [];
      if (typeof event === 'string' && isObject(args)) return { raise: event, ...(Object.keys(args).length === 0 ? {} : { args: expandArgs(args) }) };
    }
    if ((word === 'open' || word === 'close') && typeof inner === 'string') return word === 'open' ? { open: inner } : { close: inner };
    if ((ON_WORDS as readonly string[]).includes(word ?? '')) {
      problems.push(`${where}: "${word}" is written ${word === 'set' ? '{ "set": { "local.name": value } }' : word === 'raise' ? '{ "raise": "event" } or { "raise": { "event": { ... } } }' : `{ "${word}": "handle" }`}`);
      return { action: '' };
    }
  }
  // The long form of the other four is kept as written.
  if (isObject(value) && (isObject(value['set']) || typeof value['raise'] === 'string' || typeof value['open'] === 'string' || typeof value['close'] === 'string') && value['action'] === undefined) return value as unknown as OnRef;
  return expandAction(value, problems, where);
}

function expandAction(value: Json, problems: string[], where: string): ActionRef {
  if (typeof value === 'string') return { action: value };
  if (isObject(value) && typeof value['action'] === 'string') return value as unknown as ActionRef;
  const [action, args] = isObject(value) ? (Object.entries(value)[0] ?? []) : [];
  if (action === undefined || !isObject(args) || !isObject(value) || Object.keys(value).length !== 1) {
    problems.push(`${where}: an event names an action, as "plans.choose" or { "plans.choose": { "plan": "@plan.id" } }`);
    return { action: '' };
  }
  const expanded = Object.fromEntries(Object.entries(args).map(([name, arg]) => [name, expandValue(arg)]));
  return { action, ...(Object.keys(expanded).length === 0 ? {} : { args: expanded }) };
}

/**
 * Turns one placed block into the long form, with everything inside it.
 * A block already in the long form keeps its own fields exactly, and the blocks in its slots are still turned.
 */
export function expandNode(node: Json, cards: CardIndex, problems: string[] = [], where = 'composition'): CompositionNode {
  if (!isObject(node)) {
    problems.push(`${where}: a placed block is written { "name": { ... } }`);
    return {};
  }
  if (typeof node['use'] === 'string') {
    const long = { ...(node as CompositionNode) } as Record<string, unknown>;
    if (isObject(node['slots'])) long['slots'] = Object.fromEntries(Object.entries(node['slots']).map(([slot, children]) => [slot, expandChildren(children, cards, problems, `${where}.${slot}`)]));
    if (node['otherwise'] !== undefined) long['otherwise'] = expandChildren(node['otherwise'], cards, problems, `${where}.otherwise`);
    if (node['behaviours'] !== undefined) long['behaviours'] = expandBehaviours(node['behaviours'], problems, `${where}.behaviours`);
    return long as CompositionNode;
  }
  const keys = Object.keys(node);
  // An outlet that picks the page's blocks for one item of a list (0057): `{ "outlet": "panels", "pick": "@tab.key" }`.
  if (typeof node['outlet'] === 'string' && keys.length === 2 && keys.includes('pick')) return { outlet: node['outlet'], pick: expandValue(node['pick']) as Bind };
  const use = keys[0];
  if (use === undefined || keys.length !== 1) {
    problems.push(`${where}: a placed block has one name, as { "name": { ... } }. This one has ${keys.length === 0 ? 'none' : keys.join(', ')}`);
    return {};
  }
  if (use === 'outlet' && typeof node[use] === 'string') return { outlet: node[use] };
  const written = ownValue(node, use);
  if (!Array.isArray(written) && !isObject(written)) {
    problems.push(`${where}: after "${use}" comes its settings as an object, or its children as a list`);
    return { use };
  }
  const body: JsonObject = Array.isArray(written) ? { children: written } : written;
  const known = names(ownValue(cards, use));
  const at = `${where}.${use}`;

  const props: Record<string, Json> = {};
  const text: Record<string, Json> = {};
  const slots: Record<string, readonly CompositionNode[]> = {};
  const on: Record<string, OnSteps> = {};
  const reach: Record<string, Record<string, Json>> = {};
  const rest: { each?: Json; as?: string; key?: Json; when?: Json; otherwise?: readonly CompositionNode[]; container?: Json; enter?: MotionStep; enterOn?: EnterOn; stagger?: string; window?: Json; leave?: MotionStep; pace?: MotionPace; ease?: MotionEase; delay?: MotionDelay; keepmounted?: boolean; focusfirst?: boolean; reveal?: Reveal; print?: Json; screens?: Json; part?: Json; handle?: Json; behaviours?: readonly BehaviourUse[] } = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === 'each') {
      const match = typeof value === 'string' ? /^(@\S+) as (\S+)$/.exec(value) : null;
      if (match === null) rest.each = expandValue(value);
      else {
        rest.each = expandValue(match[1]);
        rest.as = match[2] as string;
      }
    } else if (key === 'as' && typeof value === 'string') rest.as = value;
    else if (key === 'key') rest.key = expandValue(value);
    else if (key === 'when') rest.when = expandValue(value);
    else if (key === 'otherwise') rest.otherwise = expandChildren(value, cards, problems, `${at}.otherwise`);
    else if (key === 'enterOn') {
      if (typeof value === 'string' && (ENTER_ONS as readonly string[]).includes(value)) rest.enterOn = value as EnterOn;
      else problems.push(`${at}: "enterOn" is one of ${ENTER_ONS.join(', ')}`);
    } else if (key === 'stagger') {
      // A step of the brand's stagger scale. The check says when the scale has no such step (IR105).
      if (typeof value === 'string') rest.stagger = value;
      else problems.push(`${at}: "stagger" is the name of a step of the stagger scale, such as "regular"`);
    }
    else if (key === 'window') {
      const known = typeof value === 'boolean' || (typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).every(name => name === 'current' || name === 'words'));
      if (!known) problems.push(`${at}: "window" is true, false, or an object of "current" and "words"`);
      else rest.window = typeof value === 'boolean' ? value : Object.fromEntries(Object.entries(value as Record<string, Json>).map(([name, one]) => [name, expandValue(one)]));
    }
    else if (key === 'container') rest.container = value;
    // Kept as written: the check says when it is not show, hide or only (IR140), with a fix, as for any other setting.
    else if (key === 'print') rest.print = value;
    // Kept as written: the check says when it is not a screen size (IR185).
    else if (key === 'screens') rest.screens = value;
    // Kept as written: the check says when it is not true, or sits where a part may not (IR141).
    else if (key === 'part') rest.part = value;
    // Kept as written: the check says when it is not a name, or is used twice in one composition (IR143).
    else if (key === 'handle') rest.handle = value;
    else if (key === 'behaviours') rest.behaviours = expandBehaviours(value, problems, `${at}.behaviours`);
    else if (key === 'enter' || key === 'leave') {
      if (typeof value === 'string' && (MOTION_STEPS as readonly string[]).includes(value)) rest[key] = value as MotionStep;
      else problems.push(`${at}: "${key}" is one of ${MOTION_STEPS.join(', ')}`);
    }
    else if (key === 'pace' || key === 'ease' || key === 'delay' || key === 'reveal') {
      const known = { pace: MOTION_PACES, ease: MOTION_EASES, delay: MOTION_DELAYS, reveal: REVEALS }[key] as readonly string[];
      if (typeof value === 'string' && known.includes(value)) Object.assign(rest, { [key]: value });
      else problems.push(`${at}: "${key}" is one of ${known.join(', ')}`);
    } else if (key === 'keepmounted' || key === 'focusfirst') {
      if (typeof value === 'boolean') rest[key] = value;
      else problems.push(`${at}: "${key}" is true or false`);
    }
    else if (key.startsWith('on ')) on[key.slice(3)] = expandSteps(value, problems, `${at}.${key}`);
    else if (key.startsWith(SLOT)) {
      const name = key.slice(SLOT.length);
      if (!hasSlot(known.slots, name) && ownValue(cards, use) !== undefined) problems.push(`${at}: "${use}" has no slot "${name}"`);
      slots[name] = expandChildren(value, cards, problems, `${at}.${key}`);
    }
    // `"close.tap": "roomy"` sets "tap" on the part of the composition named "close" (0053). The check says when it reaches nothing (IR305).
    else if (REACH.test(key)) {
      const [handle = '', setting = ''] = key.split('.');
      reach[handle] = { ...ownValue(reach, handle), [setting]: expandValue(value) };
    }
    else if (key === 'children') {
      const only = mainSlot(known.slots);
      if (only === undefined && ownValue(cards, use) !== undefined) {
        problems.push(`${at}: "children" is for a block with one slot. "${use}" has ${known.slots.length === 0 ? 'none' : `${known.slots.join(', ')}. Name the slot`}`);
      }
      slots[only ?? 'children'] = expandChildren(value, cards, problems, `${at}.children`);
    }
    // A name that is a slot and a setting is the setting unless what is written is a list, as blocks in a slot are.
    else if (hasSlot(known.slots, key) && (Array.isArray(value) || (!known.settings.has(key) && !(use === 'segment-field' && key === 'end')))) slots[key] = expandChildren(value, cards, problems, `${at}.${key}`);
    else if (known.words.has(key)) text[key] = expandValue(value);
    // A name the card does not have is kept as a setting, so the check names it as it does today.
    else props[key] = expandValue(value);
  }
  return {
    use,
    ...(Object.keys(props).length === 0 ? {} : { props }),
    ...(Object.keys(text).length === 0 ? {} : { text }),
    ...(Object.keys(slots).length === 0 ? {} : { slots }),
    ...(Object.keys(on).length === 0 ? {} : { on }),
    ...(Object.keys(reach).length === 0 ? {} : { reach }),
    ...rest,
  } as CompositionNode;
}

/**
 * A node's behaviours in the long form (0053): `"dismiss"` is `{ "use": "dismiss" }`, and `{ "trap-focus": { "active":
 * "@props.open" } }` is `{ "use": "trap-focus", "with": { "active": { "$bind": "props.open" } } }`. The long form is kept.
 */
function expandBehaviours(value: Json, problems: string[], where: string): readonly BehaviourUse[] {
  if (!Array.isArray(value)) {
    problems.push(`${where}: "behaviours" is a list, such as ["dismiss", { "trap-focus": { "active": "@props.open" } }]`);
    return [];
  }
  return value.flatMap((one, index): BehaviourUse[] => {
    if (typeof one === 'string') return [{ use: one }];
    if (isObject(one) && typeof one['use'] === 'string') {
      const given = isObject(one['with']) ? Object.fromEntries(Object.entries(one['with']).map(([name, read]) => [name, expandValue(read)])) : undefined;
      return [{ use: one['use'], ...(given === undefined ? {} : { with: given }) }];
    }
    const [name, reads] = isObject(one) ? (Object.entries(one)[0] ?? []) : [];
    if (name === undefined || !isObject(reads) || !isObject(one) || Object.keys(one).length !== 1) {
      problems.push(`${where}[${index}]: a behaviour is its name, as "dismiss", or its name and what it reads, as { "trap-focus": { "active": "@props.open" } }`);
      return [];
    }
    const given = Object.fromEntries(Object.entries(reads).map(([read, bound]) => [read, expandValue(bound)]));
    return [{ use: name, ...(Object.keys(given).length === 0 ? {} : { with: given }) }];
  });
}

/** A node's behaviours in the short form: a name alone when it reads nothing, else its name and what it reads. */
function shortenBehaviours(uses: readonly BehaviourUse[]): Json {
  return uses.map(one => (one.with === undefined || Object.keys(one.with).length === 0 ? one.use : { [one.use]: Object.fromEntries(Object.entries(one.with).map(([name, read]) => [name, shortenValue(read)])) }));
}

const shortArgs = (args: Readonly<Record<string, unknown>>): JsonObject => Object.fromEntries(Object.entries(args).map(([name, arg]) => [name, shortenValue(arg)]));

/** What one event does, in the short form: one step, or the list of them. */
function shortSteps(steps: OnSteps): Json {
  return Array.isArray(steps) ? (steps as readonly OnRef[]).map(shortOn) : shortOn(steps as OnRef);
}

/** One `on` entry in the short form. */
function shortOn(ref: OnRef): Json {
  const timing = Object.fromEntries(STEP_TIMING.flatMap(key => (ref[key] === undefined ? [] : [[key, ref[key] as Json]])));
  if (Object.keys(timing).length > 0) {
    const step = shortOn(Object.fromEntries(Object.entries(ref).filter(([key]) => !(STEP_TIMING as readonly string[]).includes(key))) as unknown as OnRef);
    // An action that takes nothing is its name alone, which has no place for a time beside it.
    return { ...timing, ...(typeof step === 'string' ? { [step]: {} } : (step as JsonObject)) };
  }
  if (isActionRef(ref)) return ref.args === undefined ? ref.action : { [ref.action]: shortArgs(ref.args) };
  if ('set' in ref) return { set: shortArgs(ref.set) };
  if ('raise' in ref) return ref.args === undefined ? { raise: ref.raise } : { raise: { [ref.raise]: shortArgs(ref.args) } };
  return ref;
}

function shortNode(node: CompositionNode, cards: CardIndex): Json {
  if (node.use === undefined) return node;
  const known = names(ownValue(cards, node.use));
  const body: JsonObject = {};
  for (const [key, value] of Object.entries({ ...node.props, ...node.text })) body[key] = shortenValue(value);
  if (node.each !== undefined) {
    const each = shortenValue(node.each);
    if (typeof each === 'string' && node.as !== undefined && /^\S+$/.test(each) && /^\S+$/.test(node.as)) body['each'] = `${each} as ${node.as}`;
    else {
      body['each'] = each;
      if (node.as !== undefined) body['as'] = node.as;
    }
  } else if (node.as !== undefined) body['as'] = node.as;
  if (node.key !== undefined) body['key'] = shortenValue(node.key);
  if (node.when !== undefined) body['when'] = shortenValue(node.when);
  if (node.otherwise !== undefined) body['otherwise'] = node.otherwise.map(child => shortenNode(child, cards));
  if (node.container !== undefined) body['container'] = node.container;
  if (node.enter !== undefined) body['enter'] = node.enter;
  if (node.enterOn !== undefined) body['enterOn'] = node.enterOn;
  if (node.stagger !== undefined) body['stagger'] = node.stagger;
  if (node.window !== undefined) body['window'] = typeof node.window === 'boolean' ? node.window : Object.fromEntries(Object.entries(node.window).map(([name, one]) => [name, shortenValue(one as Json)]));
  if (node.leave !== undefined) body['leave'] = node.leave;
  for (const key of ['pace', 'ease', 'delay', 'keepmounted', 'focusfirst', 'reveal'] as const) if (node[key] !== undefined) body[key] = node[key];
  if (node.print !== undefined) body['print'] = node.print;
  if (node.screens !== undefined) body['screens'] = node.screens;
  if (node.part !== undefined) body['part'] = node.part;
  if (node.handle !== undefined) body['handle'] = node.handle;
  for (const [handle, settings] of Object.entries(node.reach ?? {})) {
    for (const [setting, value] of Object.entries(isObject(settings as Json) ? settings : {})) body[`${handle}.${setting}`] = shortenValue(value);
  }
  if (node.behaviours !== undefined) body['behaviours'] = shortenBehaviours(node.behaviours);
  for (const [event, steps] of Object.entries(node.on ?? {})) body[`on ${event}`] = shortSteps(steps);
  for (const [slot, children] of Object.entries(node.slots ?? {})) {
    const key = mainSlot(known.slots) === slot ? 'children' : slot;
    body[Object.hasOwn(body, key) ? `${SLOT}${slot}` : key] = children.map(child => shortenNode(child, cards));
  }
  const keys = Object.keys(body);
  return { [node.use]: keys.length === 1 && keys[0] === 'children' ? body['children'] : body };
}

/**
 * Turns one placed block into the short form, with everything inside it.
 * Where the short form would not turn back into the same block, the block stays long and only its children are shortened.
 */
export function shortenNode(node: CompositionNode, cards: CardIndex): Json {
  if (node.outlet !== undefined && node.pick !== undefined && node.use === undefined) return { outlet: node.outlet, pick: shortenValue(node.pick) };
  if (node.outlet !== undefined || node.use === undefined) return node;
  const clash =
    Object.keys(node.props ?? {}).some(key => Object.hasOwn(node.text ?? {}, key) || isReserved(key)) ||
    Object.keys(node.text ?? {}).some(key => isReserved(key)) ||
    Object.keys(node.slots ?? {}).some(isReserved);
  const short = clash ? undefined : shortNode(node, cards);
  if (short !== undefined && sameData(expandNode(short, cards), node)) return short;
  if (node.slots === undefined && node.otherwise === undefined) return node;
  return {
    ...node,
    ...(node.slots === undefined ? {} : { slots: Object.fromEntries(Object.entries(node.slots).map(([slot, children]) => [slot, children.map(child => shortenNode(child, cards))])) }),
    ...(node.otherwise === undefined ? {} : { otherwise: node.otherwise.map(child => shortenNode(child, cards)) }),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Whole cards and the contract
// ---------------------------------------------------------------------------------------------------------------------

/** A card as it sits in a file: any of its shapes and placed blocks may be short. */
export type WrittenCard = JsonObject;

/**
 * A card's `props` name its settings, so a setting called `items`, `enum`, `required` or `properties` is a setting. Only
 * the long form, which says `type` or holds its `properties` as an object, is left as it is.
 */
function settingsByName(props: Json): Json {
  if (!isObject(props) || 'type' in props || isObject(props['properties'])) return props;
  return Object.fromEntries(Object.entries(props).map(([key, shape]) => [isStructural(key) ? `${key}!` : key, shape]));
}

/** The first pass over a card: its shapes. Other cards are not needed for this. */
export function expandCardShapes(card: WrittenCard, problems: string[] = []): WrittenCard {
  const at = String(card['name'] ?? 'a card');
  const result: WrittenCard = { ...card };
  if ('props' in card) result['props'] = expandSchema(settingsByName(card['props']), problems, `${at}: props`);
  if (isObject(card['events'])) {
    result['events'] = Object.fromEntries(Object.entries(card['events']).map(([event, shape]) => [event, expandSchema(shape, problems, `${at}: events.${event}`)]));
  }
  if (isObject(card['content']) && 'shape' in card['content']) {
    result['content'] = { ...card['content'], shape: expandSchema(card['content']['shape'], problems, `${at}: content.shape`) };
  }
  // A composition's local values each have a shape (0053). What one starts with is plain data, kept as written.
  if (isObject(card['local'])) {
    result['local'] = Object.fromEntries(Object.entries(card['local']).map(([name, local]) => [name, isObject(local) && 'shape' in local ? { ...local, shape: expandSchema(local['shape'], problems, `${at}: local.${name}.shape`) } : local]));
  }
  // A behaviour's events are shapes too (0053).
  if (isObject(card['raises'])) {
    result['raises'] = Object.fromEntries(Object.entries(card['raises']).map(([event, shape]) => [event, expandSchema(shape, problems, `${at}: raises.${event}`)]));
  }
  return result;
}

/** The second pass over a card: its placed blocks, read against every card's settings, words and slots. */
export function expandCardComposition(written: WrittenCard, cards: CardIndex, problems: string[] = []): WrittenCard {
  const card = mapDataInputs(written, expandValue);
  if (!Array.isArray(card['composition'])) return card;
  const at = String(card['name'] ?? 'a card');
  return { ...card, composition: card['composition'].map((node, index) => expandNode(node, cards, problems, `${at}: composition[${index}]`)) };
}

/** What a page's data is asked with is read the way a page reads a value, so `"@state.list.page"` is a bind there too (0088). */
function mapDataInputs(card: WrittenCard, turn: (value: Json) => Json): WrittenCard {
  if (!isObject(card['data'])) return card;
  const data = Object.entries(card['data']).map(([name, item]) => [name, isObject(item) && isObject(item['input']) ? { ...item, input: Object.fromEntries(Object.entries(item['input']).map(([field, value]) => [field, turn(value)])) } : item]);
  return { ...card, data: Object.fromEntries(data) };
}

/** Turns a long card into the short form: its shapes and its placed blocks. */
export function shortenCard(card: WrittenCard, cards: CardIndex): WrittenCard {
  const result: WrittenCard = { ...mapDataInputs(card, shortenValue) };
  if (isObject(card['props'])) result['props'] = shortenSchema(card['props'] as Schema);
  if (isObject(card['events'])) result['events'] = Object.fromEntries(Object.entries(card['events']).map(([event, shape]) => [event, shortenSchema(shape as Schema)]));
  if (isObject(card['raises'])) result['raises'] = Object.fromEntries(Object.entries(card['raises']).map(([event, shape]) => [event, shortenSchema(shape as Schema)]));
  if (isObject(card['local'])) result['local'] = Object.fromEntries(Object.entries(card['local']).map(([name, local]) => [name, isObject(local) && isObject(local['shape']) ? { ...local, shape: shortenSchema(local['shape'] as Schema) } : local]));
  if (isObject(card['content']) && isObject(card['content']['shape'])) result['content'] = { ...card['content'], shape: shortenSchema(card['content']['shape'] as Schema) };
  if (Array.isArray(card['composition'])) result['composition'] = card['composition'].map(node => shortenNode(node as CompositionNode, cards));
  return result;
}

/** The fields of a contract or helper item that hold a shape. */
const SHAPE_FIELDS = ['takes', 'returns', 'shape'] as const;

/**
 * The values of an action: what its `sets` puts in each state path, and what each of its `runs` hands on in `with`.
 * They are read the way a page reads a value, so `"@args.id"` is a bind there too (#137), and `"\@"` is plain text.
 */
function mapActionValues(item: JsonObject, turn: (value: Json) => Json): JsonObject {
  const result: JsonObject = { ...item };
  for (const part of ['sets', 'before', 'failed']) {
    const writes = item[part];
    if (isObject(writes)) result[part] = Object.fromEntries(Object.entries(writes).map(([path, value]) => [path, turn(value)]));
  }
  if (Array.isArray(item['runs'])) {
    result['runs'] = item['runs'].map(run => (isObject(run) && isObject(run['with']) ? { ...run, with: Object.fromEntries(Object.entries(run['with']).map(([name, value]) => [name, turn(value)])) } : run));
  }
  return result;
}

/** Turns every item in a contract file (calls, actions, state) or the helpers file into the long form: its shapes, and an action's values. */
export function expandItems<T>(items: Readonly<Record<string, T>>, file: string, problems: string[] = []): Record<string, T> {
  return Object.fromEntries(
    Object.entries(items).map(([name, item]) => {
      if (!isObject(item)) return [name, item];
      const result: JsonObject = mapActionValues(item, expandValue);
      for (const field of SHAPE_FIELDS) if (field in item) result[field] = expandSchema(item[field], problems, `${file}: ${name}.${field}`);
      // A helper's `value` is the shape of what it is passed (0069). Only helpers have one.
      if (file === 'helpers.json' && 'value' in item) result['value'] = expandSchema(item['value'], problems, `${file}: ${name}.value`);
      // A site's helper (0084): its steps and what it gives are written as a page writes a value.
      if (file === 'helpers.json' && isObject(item['steps'])) result['steps'] = Object.fromEntries(Object.entries(item['steps']).map(([step, value]) => [step, expandValue(value)]));
      if (file === 'helpers.json' && 'gives' in item) result['gives'] = expandValue(item['gives']);
      return [name, result as T];
    }),
  );
}

/** Turns every item in a contract file or the helpers file into the short form: its shapes, and an action's values. */
export function shortenItems(items: Readonly<Record<string, Json>>): Record<string, Json> {
  return Object.fromEntries(
    Object.entries(items).map(([name, item]) => {
      if (!isObject(item)) return [name, item];
      const result: JsonObject = mapActionValues(item, shortenValue);
      for (const field of SHAPE_FIELDS) if (isObject(item[field])) result[field] = shortenSchema(item[field] as Schema);
      if (isObject(item['value']) && 'cases' in item) result['value'] = shortenSchema(item['value'] as Schema);
      if (isObject(item['steps']) && 'cases' in item) {
        result['steps'] = Object.fromEntries(Object.entries(item['steps']).map(([step, value]) => [step, shortenValue(value)]));
        if ('gives' in item) result['gives'] = shortenValue(item['gives'] as Json);
      }
      return [name, result];
    }),
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Writing a file out
// ---------------------------------------------------------------------------------------------------------------------

const WIDTH = 120;

function onOneLine(value: Json): string {
  if (Array.isArray(value)) return value.length === 0 ? '[]' : `[${value.map(onOneLine).join(', ')}]`;
  if (isObject(value)) {
    const entries = Object.entries(value);
    return entries.length === 0 ? '{}' : `{ ${entries.map(([key, inner]) => `${JSON.stringify(key)}: ${onOneLine(inner)}`).join(', ')} }`;
  }
  return JSON.stringify(value);
}

function printed(value: Json, indent: number, lead: number): string {
  const flat = onOneLine(value);
  if (indent + lead + flat.length <= WIDTH || (!Array.isArray(value) && !isObject(value))) return flat;
  const pad = ' '.repeat(indent + 2);
  const end = ' '.repeat(indent);
  if (Array.isArray(value)) return `[\n${value.map(item => pad + printed(item, indent + 2, 0)).join(',\n')}\n${end}]`;
  const lines = Object.entries(value as JsonObject).map(([key, inner]) => {
    const label = `${JSON.stringify(key)}: `;
    return pad + label + printed(inner, indent + 2, label.length);
  });
  return `{\n${lines.join(',\n')}\n${end}}`;
}

/** Writes plain data as JSON the way a person would: what fits on one line stays on one line. */
export function print(value: Json): string {
  return `${printed(value, 0, 0)}\n`;
}
