import { ownValue } from '../own.ts';
import type { Bind, CompositionNode, PluralForms, TextValue, WordRef, Words } from '@inregister/definition';
import { handleId } from '../handles.ts';
import type { OverlayStack } from '../contract/overlays.ts';
import { helpersComing, isOwn, oneValue, runHelper } from '../helpers.ts';
import type { HelperCard } from '../helpers.ts';
import { formatValue, numberFormat } from '../format.ts';
import type { Settings } from '../format.ts';

/** Slot content a parent handed down: the nodes as written, and the parent's scope, where they are drawn and kept up to date. */
export interface SlotFill {
  readonly nodes: readonly CompositionNode[];
  readonly scope: Scope;
}

/** Everything a `$bind` path can start from at one point in the tree. */
export interface Scope {
  /** The enclosing composite's own props. */
  readonly props: Readonly<Record<string, unknown>>;
  /** The enclosing composite's own text slots, already turned into words. */
  readonly text: Readonly<Record<string, string>>;
  /** The page's content. Only set at page level. */
  readonly content: unknown;
  /** The page's data, by name. Only set at page level. */
  readonly data: Readonly<Record<string, unknown>>;
  /** The days and bounds of constraints, by name (0125). Only set at page level. */
  readonly constraints?: Readonly<Record<string, unknown>>;
  /** Where each of the page's calls is, by the same names as `data`: `pending`, `ready` or `error`. Only set at page level. */
  readonly status?: Readonly<Record<string, string>>;
  /** Shared state, by the names in `contract/state.json`. Only set at page level, so a composite cannot read it. */
  readonly state: Readonly<Record<string, unknown>> | undefined;
  /** For each name in the page's address, a path ready for another value of it (0088). Only set at page level. */
  readonly address?: Readonly<Record<string, string>>;
  /** Loop variables from `each` / `as`. */
  readonly vars: Readonly<Record<string, unknown>>;
  /** What an event carried. Only set while resolving `on` args. */
  readonly event?: unknown;
  /** Slot content handed to the enclosing composite. */
  readonly slots: Readonly<Record<string, SlotFill>>;
  /** The parts the enclosing card names with `handle`, and where this copy of the card sits, so `handle.<name>` gives an id (0053). */
  readonly handles?: Handles;
  /** The place in the page tree of what is being drawn, such as `.0.main.1`. */
  readonly place?: string;
  /** The key, or the index where a list gives no key, of each list of the enclosing card that repeats what is being drawn, outermost first. */
  readonly repeat?: readonly (number | string)[];
  /**
   * Settings the use of the enclosing composition set on its handled parts, by handle and setting, already read in the use's
   * own scope (0053, answer 6). The part with that handle takes each in place of what the composition wrote.
   */
  readonly reach?: Readonly<Record<string, Readonly<Record<string, unknown>>>> | undefined;
  /** The values the enclosing composition holds itself (0053), for this copy of it. Not in the state registry. */
  readonly local?: LocalFrame;
  /** The page's language, with its region and the formatters (0067), so a bind shown `as` a formatter is written for the reader. */
  readonly language?: Language;
  /** The overlay stack (0053): which overlays are open. The same for a page and every composition in it. */
  readonly overlays?: Pick<OverlayStack, 'isOpen' | 'opened'>;
  /**
   * The overlay at the root of this composition, when the page placed the composition with a handle: the overlay is on the
   * stack by the page's handle, so the page can open it, and the composition reads and closes it by its own.
   */
  readonly stackAs?: { readonly root: CompositionNode; readonly handle: string; readonly id: string };
}

/** One drawn copy of a composition's local values, and the way to change them or raise the composition's events (0053). */
export interface LocalFrame {
  readonly values: Readonly<Record<string, unknown>>;
  /** A control of this copy turned itself over, so the next value set is shown even when it is the value already held. */
  stale?: boolean;
  set(name: string, value: unknown): void;
  raise(event: string, detail: Readonly<Record<string, unknown>>): Promise<boolean> | undefined;
}

/** The id an overlay with this handle is on the stack by, from where the handle is written. */
export function overlayKeyIn(scope: Scope, handle: string): string | undefined {
  if (scope.stackAs?.handle === handle) return scope.stackAs.id;
  return handleIdIn(scope, handle);
}

/** One drawn copy of a card that names parts with `handle` (0053). */
export interface Handles {
  /** The definition's name: the registry or project the card is registered in. */
  readonly registry: string;
  /** The card's registered name. */
  readonly composition: string;
  /** Where this copy of the card sits in the page tree, with its place in any list outside it. `''` for the page. */
  readonly place: string;
  /** Each handle the card gives, with the number of `each` nodes that repeat its part. */
  readonly depth: ReadonlyMap<string, number>;
}

/** The handles a card's own nodes carry, each with how many `each` nodes repeat it. Nested cards keep their own. */
const depths = new WeakMap<readonly CompositionNode[], ReadonlyMap<string, number>>();

export function handleDepths(composition: readonly CompositionNode[]): ReadonlyMap<string, number> {
  const known = depths.get(composition);
  if (known !== undefined) return known;
  const found = new Map<string, number>();
  const walk = (nodes: readonly CompositionNode[], depth: number): void => {
    for (const node of nodes) {
      const inside = node.each === undefined ? depth : depth + 1;
      if (typeof node.handle === 'string' && !found.has(node.handle)) found.set(node.handle, inside);
      for (const children of [...Object.values(node.slots ?? {}), node.otherwise ?? []]) walk(children, inside);
    }
  };
  walk(composition, 0);
  depths.set(composition, found);
  return found;
}

/** The id of the part named `name` in the card being drawn, from this spot: in the same item of each list that repeats it. */
/**
 * The settings a use sets on the handled parts of the composition it uses (0053), read in the use's own scope, so a bind reads
 * the page. The composition's scope gets the finished values as `reach`, and sees nothing else of the page.
 */
export function reachOf(node: CompositionNode, scope: Scope): Scope['reach'] {
  if (node.reach === undefined) return undefined;
  const reach: Record<string, Record<string, unknown>> = {};
  for (const [handle, settings] of Object.entries(node.reach)) {
    const own: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(settings)) own[name] = resolveValue(value, scope);
    reach[handle] = own;
  }
  return reach;
}

/**
 * A variant (0063) is a bundle of a block's own settings, for a coded atom or a composition alike. The use picks one with
 * `variant`, and what the use gives itself wins over the variant's. Fills `props` in place.
 */
export function withVariant(props: Record<string, unknown>, use: string | undefined, variants: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, unknown>>>>>> | undefined): void {
  const variant = props['variant'];
  if (typeof variant !== 'string' || use === undefined || variants === undefined || !Object.hasOwn(variants, use)) return;
  const sets = ownValue(variants, use);
  const settings = sets !== undefined && Object.hasOwn(sets, variant) ? sets[variant] : undefined;
  for (const [name, value] of Object.entries(settings ?? {})) if (!Object.hasOwn(props, name)) props[name] = value;
}

/**
 * A node's settings, read in its scope, with what the composition's use set on it by its handle in place of what the
 * composition wrote (0053). A part the page put in the composition's slot is drawn in the page's scope, so it is never reached.
 */
export function settingsOf(node: CompositionNode, scope: Scope): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.props ?? {})) props[name] = resolveValue(value, scope);
  const reached = node.handle === undefined ? undefined : ownValue(scope.reach, node.handle);
  if (reached !== undefined) Object.assign(props, reached);
  return props;
}

export function handleIdIn(scope: Scope, name: string): string | undefined {
  const handles = scope.handles;
  const depth = handles?.depth.get(name);
  if (handles === undefined || depth === undefined) return undefined;
  const repeat = (scope.repeat ?? []).slice(0, depth);
  return handleId({ registry: handles.registry, composition: handles.composition, place: handles.place, handle: name, ...(repeat.length === 0 ? {} : { repeat }) });
}

export function isBind(value: unknown): value is Bind {
  return typeof value === 'object' && value !== null && '$bind' in value && typeof value.$bind === 'string';
}

export function isWordRef(value: unknown): value is WordRef {
  return typeof value === 'object' && value !== null && '$word' in value && typeof value.$word === 'string';
}

function step(from: unknown, key: string): unknown {
  if (from === null || from === undefined) return undefined;
  if (Array.isArray(from)) return key === 'length' ? from.length : from[Number(key)];
  if (typeof from === 'object') return ownValue(from as Readonly<Record<string, unknown>>, key);
  return undefined;
}

const split = (path: string): { readonly head: string; readonly rest: readonly string[] } => {
  const [head = '', ...rest] = path.split('.');
  return { head, rest };
};

/** The paths read so far, in their parts: a long list reads the same few once for every row (issue 362). */
const parted = new Map<string, { readonly head: string; readonly rest: readonly string[] }>();

function partsOf(path: string): { readonly head: string; readonly rest: readonly string[] } {
  const known = parted.get(path);
  if (known !== undefined) return known;
  const parts = split(path);
  // A server draws many definitions in its life, so what is kept has an end.
  if (parted.size >= 5000) parted.clear();
  parted.set(path, parts);
  return parts;
}

/** Follows a dotted `$bind` path from the right starting point. A path that leads nowhere gives `undefined`. */
export function resolveBind(path: string, scope: Scope): unknown {
  const { head, rest } = scope.repeat === undefined ? split(path) : partsOf(path);
  let value: unknown;
  // A loop variable is the writer's own and wins over every other start, `event` and `data` too, as the check reads it.
  if (Object.hasOwn(scope.vars, head)) value = scope.vars[head];
  else switch (head) {
    case 'props':
      value = scope.props;
      break;
    case 'text':
      value = scope.text;
      break;
    case 'content':
      value = scope.content;
      break;
    case 'data':
      value = scope.data;
      break;
    case 'status':
      value = scope.status;
      break;
    case 'state':
      value = scope.state;
      break;
    case 'address':
      value = scope.address;
      break;
    case 'constraint':
      value = scope.constraints;
      break;
    case 'event':
      value = scope.event;
      break;
    case 'local':
      value = scope.local?.values;
      break;
    case 'open': {
      // `open.<handle>`: whether the overlay with that handle is open on the overlay stack (0053).
      const key = rest.length === 1 && rest[0] !== undefined ? overlayKeyIn(scope, rest[0]) : undefined;
      return key !== undefined && scope.overlays?.isOpen(key) === true;
    }
    case 'overlays': {
      // `overlays.open` and `overlays.count`: whether any overlay is open, and how many, anywhere on the page.
      const count = scope.overlays?.opened().length ?? 0;
      value = { open: count > 0, count };
      break;
    }
    case 'slots':
      // `slots.<name>`: whether the use gave the composition's slot of that name anything (0055).
      return rest.length === 1 && rest[0] !== undefined ? (ownValue(scope.slots, rest[0])?.nodes.length ?? 0) > 0 : undefined;
    case 'handle':
      // `handle.<name>` gives the id of the part with that handle (0053).
      // An overlay the page placed the composition by is on the page under the page's handle, not the card's own.
      return rest.length === 1 && rest[0] !== undefined ? overlayKeyIn(scope, rest[0]) : undefined;
    default:
      value = undefined;
  }
  for (const key of rest) value = step(value, key);
  return value;
}

/** An arg as written: a bind, or a list or group that may hold binds, each read where it sits (0074). */
function resolveArg(arg: unknown, scope: Scope): unknown {
  if (isBind(arg)) return resolveValue(arg, scope);
  if (Array.isArray(arg)) return arg.map(one => resolveArg(one, scope));
  if (typeof arg === 'object' && arg !== null) return Object.fromEntries(Object.entries(arg).map(([name, one]) => [name, resolveArg(one, scope)]));
  return arg;
}

/** What a bind over a list or a group last gave, for each list it was given. */
const answers = new WeakMap<Bind, WeakMap<object, { readonly args: unknown; readonly language: string | undefined; readonly cards: Language['helpers']; readonly gave: unknown }>>();

/** The same plain data. A part that is the very same is not looked into, so long lists that did not change cost nothing. */
function alike(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  if (typeof one !== 'object' || typeof two !== 'object' || one === null || two === null || Array.isArray(one) !== Array.isArray(two)) return false;
  const keys = Object.keys(one);
  return keys.length === Object.keys(two).length && keys.every(key => Object.hasOwn(two, key) && alike((one as Record<string, unknown>)[key], (two as Record<string, unknown>)[key]));
}

/**
 * A helper over a list or a group, worked out again only when something it reads has changed (0074). State, local values and
 * call answers are replaced, never changed in place, so the same value with the same args gives the same answer. A new list
 * that holds the very same items in the same order is given back as the old one, so whatever reads it has nothing to do.
 * A helper over a single value costs less than the looking up, so it is simply run.
 */
function workedOut(bind: Bind, name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string | undefined, cards: Language['helpers']): unknown {
  if (typeof value !== 'object' || value === null) return runHelper(name, value, args, language, cards);
  let byValue = answers.get(bind);
  if (byValue === undefined) answers.set(bind, (byValue = new WeakMap()));
  const last = byValue.get(value);
  if (last !== undefined && last.language === language && last.cards === cards && alike(last.args, args)) return last.gave;
  let gave = runHelper(name, value, args, language, cards);
  // Nothing stands for a helper whose code is not here yet, so that answer is not kept (0284).
  if (helpersComing() !== undefined) return gave;
  const before = last?.gave;
  if (Array.isArray(gave) && Array.isArray(before) && gave.length === before.length && gave.every((item, index) => item === (before as unknown[])[index])) gave = before;
  byValue.set(value, { args, language, cards, gave });
  return gave;
}

/**
 * A value is a literal, or a `$bind`. A bind with `via` is passed through that named helper. A bind with `as` is written as
 * words by that named formatter, for the page's language and region (0067).
 */
export function resolveValue(value: unknown, scope: Scope): unknown {
  if (!isBind(value)) return value;
  const found = resolveBind(value.$bind, scope);
  if (value.via === undefined && value.as === undefined) return found;
  const { via } = value;
  const helpers = scope.language?.helpers;
  const work = (): unknown => {
    const args: Record<string, unknown> = {};
    for (const [name, arg] of Object.entries(value.args ?? {})) args[name] = resolveArg(arg, scope);
    return via === undefined ? shownAs(value, found, args, scope) : workedOut(value, via, found, args, scope.language?.locale ?? scope.language?.id, helpers);
  };
  // What is handed to a site's own helper is worked out within its limit too: that is where one is nested in another.
  return via !== undefined && isOwn(via, helpers) ? oneValue(via, work) : work();
}

/** A value as words, by the named formatter. */
function shownAs(value: Bind, found: unknown, args: Readonly<Record<string, unknown>>, scope: Scope): unknown {
  const language = scope.language ?? { id: 'en', words: {} };
  return formatValue(value.as ?? '', language.formatters ?? {}, found, args, { locale: language.locale ?? language.id, words: language.words });
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function isPluralForms(word: string | PluralForms): word is PluralForms {
  return typeof word !== 'string';
}

/** Words for one language, with the language itself for number rules and number formatting. */
export interface Language {
  readonly id: string;
  readonly words: Words;
  /** The language with the page's region, such as `en-NZ`, for formatters. The language alone when the page has no region. */
  readonly locale?: string;
  /** The definition's named formatters (0067). */
  readonly formatters?: Readonly<Record<string, Settings>>;
  /** The definition's helper cards. Only a site's own are read here, for their steps (0084). */
  readonly helpers?: Readonly<Record<string, HelperCard>>;
}

const said = new Set<string>();

/** A word the page asks for and the language does not have shows as nothing. In development that is said once in the console, with the key. */
function warnMissing(key: string, language: string): void {
  if (globalThis.process?.env?.['NODE_ENV'] === 'production') return;
  const note = `${language}:${key}`;
  if (said.has(note)) return;
  said.add(note);
  console.warn(`InRegisterAi: the word "${key}" has no text in the language "${language}", so it shows as nothing. Add it to the words for "${language}".`);
}

/**
 * The blank whose number picks a word's form: the one named `count`, or else the first that holds a number, in the order
 * written. The check asks for `count` wherever two blanks could hold numbers (IR209).
 */
function formPicker(ref: WordRef, raw: Readonly<Record<string, unknown>>): string | undefined {
  if (Object.hasOwn(raw, 'count')) return 'count';
  return Object.keys(ref.values ?? {}).find(name => typeof ownValue(raw, name) === 'number');
}

function resolveWord(ref: WordRef, scope: Scope, language: Language): string {
  const key = ref.select === undefined ? ref.$word : `${ref.$word}.${asText(resolveValue(ref.select, scope))}`;
  const word = ownValue(language.words, key);
  if (word === undefined) {
    warnMissing(key, language.id);
    return '';
  }

  // Each blank as it is shown, and as the value it holds: a blank shown by a formatter is words, but its number still picks the form.
  const values: Record<string, unknown> = {};
  const raw: Record<string, unknown> = {};
  for (const [name, bind] of Object.entries(ref.values ?? {})) {
    values[name] = resolveValue(bind, scope);
    raw[name] = isBind(bind) && bind.as !== undefined ? resolveBind(bind.$bind, scope) : ownValue(values, name);
  }

  let sentence: string;
  if (isPluralForms(word)) {
    const pick = formPicker(ref, raw);
    const count = Number(pick === undefined ? 0 : ownValue(raw, pick));
    // A blank shown as a place in an order picks by the language's ordinal rules: 1st, 2nd, 3rd (0067).
    const by = pick === undefined ? undefined : ownValue(ref.values, pick);
    const type: Intl.PluralRuleType = isBind(by) && by.as !== undefined && ownValue(language.formatters, by.as)?.kind === 'ordinal' ? 'ordinal' : 'cardinal';
    const form = new Intl.PluralRules(language.locale ?? language.id, { type }).select(Number.isFinite(count) ? count : 0);
    sentence = word[form] ?? word.other ?? '';
  } else {
    sentence = word;
  }

  return sentence.replace(/\{(\w+)\}/g, (blank, name: string) => {
    const value = ownValue(values, name);
    // Asked for only where there is a number: the first number format a browser makes takes 30 ms on a slow phone (issue 422).
    if (typeof value === 'number') return numberFormat(language.locale ?? language.id).format(value);
    return value === undefined ? blank : asText(value);
  });
}

/** Turns a text value into the words to show, in the current language. */
export function resolveText(value: TextValue, scope: Scope, language: Language): string {
  if (isWordRef(value)) return resolveWord(value, scope, language);
  return asText(resolveValue(value, scope));
}
