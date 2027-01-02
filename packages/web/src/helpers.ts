import type { Helper, ShippedHelper } from '@inregister/definition';
import { runSteps, StepsRefused } from '@inregister/definition/steps';
import { isSafeAddress } from './address.ts';
import { currentDefinition, currentPage } from './defaults.ts';
import { BIND_WORK, TooMuchWork, isCounting, spend, withWork } from './work.ts';
import { asNumber, fieldOf, fieldsOf, groupOf, keptIn, keyOf, letters, listOf, missing, nameOf, namesOf, newOperation, numberOf, sayOnce, sortedTree, sumOf, words, type HelperCode } from './helpers/parts.ts';
import { SELDOM, askHelpers } from './helpers/seldom.ts';

export type { HelperCode } from './helpers/parts.ts';

/** A helper as a page has it: without what is only for the check and for readers (0143). */
export type HelperCard = Omit<Helper, 'purpose' | 'cases'>;

/** Plain data only: the same text, number or yes/no, or lists and groups that hold the same things. */
function same(a: unknown, b: unknown): boolean {
  spend(typeof a === 'string' ? 1 + (a.length >> 6) : 1);
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((one, at) => same(one, (b as unknown[])[at]));
  const left = a as Readonly<Record<string, unknown>>;
  const right = b as Readonly<Record<string, unknown>>;
  const keys = fieldsOf(left);
  return keys.length === fieldsOf(right).length && keys.every(key => Object.hasOwn(right, key) && same(left[key], right[key]));
}

/**
 * What an item is known by in the list helpers (0069): its key field as words when it has one, else the item itself.
 * Every platform uses this one rule, so `kept`, `dropped`, `added` and `at` agree on which items are the same.
 */
const identity = (item: unknown): unknown => keyOf(item) ?? item;

/**
 * What a list holds, ready to be asked many times: words, numbers and yes or no at once, however long the list is, and only
 * groups and lists one by one. `add` says whether the thing was new.
 */
function holding(list: readonly unknown[]): { readonly has: (one: unknown) => boolean; readonly add: (one: unknown) => boolean } {
  const plain = new Set<unknown>();
  const groups: unknown[] = [];
  // Not a number is never the same as anything, as `same` says, and a set would find it.
  const has = (one: unknown): boolean => (typeof one === 'object' && one !== null ? groups.some(other => same(other, one)) : !Number.isNaN(one) && plain.has(one));
  const add = (one: unknown): boolean => {
    if (has(one)) return false;
    if (typeof one === 'object' && one !== null) groups.push(one);
    else plain.add(one);
    return true;
  };
  for (const one of list) add(one);
  return { has, add };
}

/** What `join` may put between its parts, by name, so no page types one. */
const SEPARATORS: Readonly<Record<string, string>> = { space: ' ', none: '', hyphen: '-', comma: ', ', slash: '/', dash: ' – ', dot: ' · ', colon: ':' };

/** The numbers of a list, or of one field of its items when a field is named. What is not a number is left out (0178). */
function numbersOf(list: readonly unknown[], field: string): readonly number[] {
  if (field !== '') spend(list.length);
  return list.flatMap(item => numberOf(field === '' ? item : fieldOf(item, field)) ?? []);
}

/** Words as they are compared when the letter case is not to matter. */
const folded = (value: unknown): string => words(value).normalize('NFC').toLowerCase();

/** The order of words in each language, made once. */
const collators = new Map<string, Intl.Collator>();

/** The longest words sought in the plain way, which looks at every letter of them again at each place. */
const PLAIN_SEARCH = 64;

/** Whether words hold `sought`. For long ones each letter of either is read about twice (Knuth, Morris and Pratt), never one times the other. */
function finder(sought: string): (text: string) => boolean {
  if (sought.length <= PLAIN_SEARCH) return text => text.includes(sought);
  spend(sought.length);
  // How much of the start is matched again when the letter after it does not match.
  const back = new Uint32Array(sought.length);
  for (let at = 1, same = 0; at < sought.length; at += 1) {
    while (same > 0 && sought.charCodeAt(at) !== sought.charCodeAt(same)) same = back[same - 1] as number;
    if (sought.charCodeAt(at) === sought.charCodeAt(same)) same += 1;
    back[at] = same;
  }
  return text => {
    for (let at = 0, same = 0; at < text.length; at += 1) {
      while (same > 0 && text.charCodeAt(at) !== sought.charCodeAt(same)) same = back[same - 1] as number;
      if (text.charCodeAt(at) === sought.charCodeAt(same)) same += 1;
      if (same === sought.length) return true;
    }
    return false;
  };
}

/** One test of `where` (0074), made ready once for a whole list. One with nothing to compare with is off, and is not made. */
function testOf(is: unknown, to: unknown): (held: unknown) => boolean {
  switch (is) {
    case 'at-least':
    case 'at-most': {
      const bound = numberOf(to);
      if (bound === undefined) return () => true;
      return held => {
        const number = numberOf(held);
        return number !== undefined && (is === 'at-least' ? number >= bound : number <= bound);
      };
    }
    case 'equals':
      return held => same(held, to);
    case 'one-of':
      return holding(namesOf(to)).has;
    case 'not-one-of': {
      const names = holding(namesOf(to));
      return held => !names.has(held);
    }
    case 'has': {
      const names = namesOf(to);
      return held => Array.isArray(held) && names.every(name => (held as unknown[]).some(one => same(one, name)));
    }
    case 'contains': {
      const wanted = folded(to).trim();
      const holds = finder(wanted);
      return held => wanted === '' || holds(folded(held));
    }
    case 'starts':
    case 'ends': {
      const wanted = folded(to).trim();
      return held => wanted === '' || (is === 'starts' ? folded(held).startsWith(wanted) : folded(held).endsWith(wanted));
    }
    case 'filled':
      return held => to !== true || (!missing(held) && held !== false);
    case 'empty':
      return held => to !== true || missing(held) || held === false;
    default:
      return () => false;
  }
}

/** Numbers by size, then everything else as words in the language's order (0074). */
function inOrder(language: string): (one: unknown, other: unknown) => number {
  const collator = keptIn(collators, language, () => new Intl.Collator(language, { numeric: true }));
  const size = (value: unknown): number | undefined => (typeof value === 'boolean' ? Number(value) : numberOf(value));
  return (one, other) => {
    spend(4);
    const left = size(one);
    const right = size(other);
    if (left !== undefined && right !== undefined) return left - right;
    if (left !== undefined || right !== undefined) return left !== undefined ? -1 : 1;
    const names = [nameOf(one), nameOf(other)] as const;
    // Words are compared a few letters at a time.
    spend(6 + ((names[0].length + names[1].length) >> 2));
    return collator.compare(...names);
  };
}

/** The key of the first of the last `count` items, such as the first message not yet read. Empty when there is none. */
function firstUnread(value: unknown, args: Readonly<Record<string, unknown>>): string {
  const list = listOf(value);
  const count = Math.trunc(asNumber(args['count'])) || 0;
  if (count < 1 || list.length === 0) return '';
  return keyOf(list[Math.max(0, list.length - count)]) ?? '';
}


/**
 * The web's code for the helpers most pages use. The rest are in `helpers/`, a file for each kind, which a release loads when a
 * page uses one (0284). A site's own helper has no code: it is steps, each one of these (0084).
 *
 * The definition holds each helper's name, shapes and worked cases (`helpers.json`), and the test runs every case against this code.
 */
const COMMON = {
  'first-unread': firstUnread,
  equals: (value, args) => same(value, args['to']),
  // The same hash on every platform: multiply by 31 and add each character's code, in 32 bits, then take the remainder of 8.
  'tone-for': value => {
    let hash = 0;
    for (const character of letters(nameOf(value))) hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
    return `data-${(hash % 8) + 1}`;
  },
  // Left out (nothing, or no value at all) or empty words give the other value; any other value, even 0 or false, is kept.
  or: (value, args) => (value === undefined || value === null || value === '' ? args['else'] : value),
  // The same as `equals`, then one of two values. A list in `to` means any of them, unless the value is a list itself.
  match: (value, args) => {
    const to = args['to'];
    const met = Array.isArray(to) && !Array.isArray(value) ? listOf(to).some(one => same(value, one)) : same(value, to);
    return met ? args['then'] : args['else'];
  },
  // Words and numbers with a space, or a named separator, between them; a part left out or empty is skipped.
  join: (value, args) => {
    const between = nameOf(args['between'] ?? '');
    // A list is its items, each a part, so a list in one value is joined too.
    const joined = [value, args['with'], args['then'], args['last']].flatMap(part => (Array.isArray(part) ? listOf(part).map(words) : [words(part)])).filter(part => part !== '').join(Object.hasOwn(SEPARATORS, between) ? SEPARATORS[between] : ' ');
    // The letters are kept and drawn too, so they count for more than being read.
    spend(8 * joined.length);
    return joined;
  },
  // Places count from 1. A place outside the list leaves it as it was.
  moved: (value, args) => {
    const list = [...listOf(value)];
    const from = asNumber(args['from']) - 1;
    const to = asNumber(args['to']) - 1;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    return list;
  },
  // Items whose key is in `by`, in that order, then the rest in their own order.
  ordered: (value, args) => {
    const list = listOf(value);
    const by = listOf(args['by']).map(nameOf);
    const first = new Map<string | undefined, unknown>();
    for (const item of list) if (!first.has(keyOf(item))) first.set(keyOf(item), item);
    const placed = new Set([...new Set(by)].flatMap(key => (first.has(key) ? [first.get(key)] : [])));
    return [...placed, ...list.filter(item => !placed.has(item))];
  },
  // The page links of a long list: one part at a time, from the place of the page shown and the number of pages.
  // The one helper that reads the definition: the image registry the release ships, never the page or a block around it. So
  // it is the same on every page of one definition (issue 268).
  'picture-file': (value, args) => {
    const items = currentDefinition()?.images?.items;
    const name = typeof value === 'string' ? value : '';
    const image = items !== undefined && name !== '' && Object.hasOwn(items, name) ? items[name] : undefined;
    if (image === undefined) return '';
    const brand = typeof args['brand'] === 'string' ? args['brand'] : '';
    const variant = brand !== '' && Object.hasOwn(image.variants, brand) ? image.variants[brand] : image.variants['default'];
    const url = variant?.url ?? '';
    return url !== '' && isSafeAddress(url) ? url : '';
  },
  holds: (value, args) => listOf(value).some(one => same(one, args['item'])),
  toggled: (value, args) => {
    const list = listOf(value);
    return list.some(one => same(one, args['item'])) ? list.filter(one => !same(one, args['item'])) : [...list, args['item']];
  },
  'holds-all': (value, args) => {
    const list = listOf(value);
    const all = listOf(args['all']);
    return all.length > 0 && all.every(holding(list).has);
  },
  'holds-part': (value, args) => {
    const list = listOf(value);
    const all = listOf(args['all']);
    const held = all.filter(holding(list).has).length;
    return held > 0 && held < all.length;
  },
  // The operations of 0069: lists, numbers, groups and yes or no. Each is pure and small, and they compose through args.
  kept: (value, args) => {
    const keys = holding(listOf(args['keys']).map(identity));
    return listOf(value).filter(item => keys.has(identity(item)));
  },
  dropped: (value, args) => {
    const keys = holding(listOf(args['keys']).map(identity));
    return listOf(value).filter(item => !keys.has(identity(item)));
  },
  added: (value, args) => {
    const held = holding(listOf(value).map(identity));
    return [...listOf(value), ...listOf(args['with']).filter(item => held.add(identity(item)))];
  },
  keys: value => listOf(value).flatMap(item => (keyOf(item) === undefined ? [] : [keyOf(item) as string])),
  count: (value, args) => {
    const items = Array.isArray(value) ? (value as unknown[]) : typeof value === 'object' && value !== null ? Object.values(value) : [];
    if (args['filled'] === true || !Array.isArray(value)) spend(items.length);
    return args['filled'] === true ? items.filter(item => !missing(item) && item !== false).length : items.length;
  },
  // The list operations of 0074: they look at a field of each item, by its name.
  where: (value, args) => {
    const tests = listOf(args['tests']).map(test => ({ fields: [fieldOf(test, 'field'), ...listOf(fieldOf(test, 'also'))].map(nameOf), is: fieldOf(test, 'is'), to: fieldOf(test, 'to') }));
    // Tests that are off are left out first, so a long list is not asked about them.
    const on = tests.filter(test => !missing(test.to)).map(test => ({ fields: test.fields, passes: testOf(test.is, test.to) }));
    const items = listOf(value);
    if (on.length === 0) return [...items];
    const any = args['pass'] === 'any';
    return items.filter(item => {
      // A test passes when any of the fields it names does.
      const met = (test: (typeof on)[number]): boolean =>
        test.fields.some(field => {
          spend(1);
          return test.passes(fieldOf(item, field));
        });
      return any ? on.some(met) : on.every(met);
    });
  },
  sorted: (value, args, language) => {
    const list = listOf(value);
    const by = nameOf(args['by'] ?? '');
    const turn = args['direction'] === 'ascending' ? 1 : args['direction'] === 'descending' ? -1 : 0;
    if (by === '' || turn === 0) return [...list];
    const compare = inOrder(language);
    const ordered = (one: unknown, other: unknown): number => {
      const [left, right] = [fieldOf(one, by), fieldOf(other, by)];
      const none = Number(missing(left)) - Number(missing(right));
      if (none !== 0) return none;
      return missing(left) ? 0 : turn * compare(left, right);
    };
    const level = nameOf(args['level'] ?? '');
    if (level !== '') return sortedTree(list, level, ordered);
    return list
      .map((item, index) => ({ item, index }))
      .sort((one, other) => ordered(one.item, other.item) || one.index - other.index)
      .map(one => one.item);
  },
  values: (value, args, language) => {
    const name = nameOf(args['field']);
    const found = new Set<unknown>();
    for (const item of listOf(value)) for (const one of namesOf(fieldOf(item, name))) if (!missing(one)) found.add(one);
    return [...found].sort(inOrder(language));
  },
  taken: (value, args) => {
    const list = listOf(value);
    const from = args['from'] === undefined ? 1 : Math.trunc(asNumber(args['from']));
    const count = args['count'] === undefined ? list.length : Math.trunc(asNumber(args['count']));
    if (!Number.isFinite(from) || !Number.isFinite(count) || from < 1 || count < 1) return [];
    return list.slice(from - 1, from - 1 + count);
  },
  total: (value, args) => {
    const of = nameOf(args['of'] ?? '');
    const times = nameOf(args['times'] ?? '');
    const list = listOf(value);
    if (times === '') return sumOf(list, of);
    spend(2 * list.length);
    return list.reduce<number>((sum, item) => sum + (numberOf(of === '' ? item : fieldOf(item, of)) ?? 0) * (numberOf(fieldOf(item, times)) ?? 0), 0);
  },
  at: (value, args) => {
    const key = args['key'];
    if (Array.isArray(value)) return listOf(value).find(item => keyOf(item) !== undefined && same(identity(item), identity(key))) ?? null;
    if (typeof value === 'object' && value !== null && typeof key === 'string' && Object.hasOwn(value, key)) return (value as Record<string, unknown>)[key];
    return null;
  },
  'with-field': (value, args) => {
    const group = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    spend(Object.keys(group).length);
    return { ...group, [nameOf(args['key'])]: args['to'] };
  },
  // Added first, then held between the bounds: the least wins over the most when they cross, so the answer is always one number.
  plus: (value, args) => {
    let sum = (numberOf(value) ?? 0) + (numberOf(args['by']) ?? 0);
    const most = numberOf(args['most']);
    const least = numberOf(args['least']);
    if (most !== undefined) sum = Math.min(sum, most);
    if (least !== undefined) sum = Math.max(sum, least);
    return sum;
  },
  compare: (value, args) => {
    const one = numberOf(value);
    const other = numberOf(args['than']);
    if (one === undefined || other === undefined) return false;
    switch (args['is']) {
      case 'below':
        return one < other;
      case 'at-most':
        return one <= other;
      case 'above':
        return one > other;
      case 'at-least':
        return one >= other;
      default:
        return false;
    }
  },
  not: value => value !== true,
  // The sums and dates of 0178. Each is one sum, or one walk of a list or of a few weeks.
  times: (value, args) => (numberOf(value) ?? 0) * (numberOf(args['by']) ?? 0),
  divided: (value, args) => {
    const by = numberOf(args['by']) ?? 0;
    const whole = by === 0 ? 0 : (numberOf(value) ?? 0) / by;
    const round = args['round'] === 'up' ? Math.ceil : args['round'] === 'down' ? Math.floor : args['round'] === 'nearest' ? Math.round : undefined;
    return round === undefined ? whole : round(whole);
  },
  average: (value, args) => {
    const numbers = numbersOf(listOf(value), nameOf(args['of'] ?? ''));
    return numbers.length === 0 ? 0 : numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
  },
  least: (value, args) => {
    const numbers = numbersOf(listOf(value), nameOf(args['of'] ?? ''));
    return numbers.length === 0 ? 0 : numbers.reduce((low, one) => Math.min(low, one));
  },
  most: (value, args) => {
    const numbers = numbersOf(listOf(value), nameOf(args['of'] ?? ''));
    return numbers.length === 0 ? 0 : numbers.reduce((high, one) => Math.max(high, one));
  },
  appended: (value, args) => {
    const list = listOf(value);
    const item = groupOf(args['item']);
    if (item === undefined) return [...list];
    const keys = new Set(list.map(keyOf));
    let key = keyOf(item);
    for (let next = list.length + 1; key === undefined || key === '' || keys.has(key); next += 1) key = `new-${next}`;
    spend(Object.keys(item).length);
    return [...list, { ...item, key }];
  },
  changed: (value, args) => {
    const list = listOf(value);
    const fields = groupOf(args['with']);
    const key = nameOf(args['key'] ?? '');
    const at = fields === undefined || key === '' ? -1 : list.findIndex(item => keyOf(item) === key);
    const out = [...list];
    if (at < 0 || fields === undefined) return out;
    const item = list[at] as Record<string, unknown>;
    spend(fieldsOf(item).length + fieldsOf(fields).length);
    out[at] = { ...item, ...fields, key: item['key'] };
    return out;
  },
} as const satisfies Readonly<Record<string, HelperCode>>;

/** Every helper the product ships that is here now. In a release, those of `helpers/` come as their files are loaded. */
export const HELPERS: typeof SELDOM & typeof COMMON = Object.assign(SELDOM, COMMON);
/** A helper with no code is a type error here. */
HELPERS satisfies Readonly<Record<ShippedHelper, HelperCode>>;

/** The helpers' code that is on its way, or nothing. */
let coming: Promise<boolean> | undefined;

/**
 * The helpers being loaded, if any, as whether any came (0284). What was worked out meanwhile has nothing in the place of each.
 * So nothing keeps that answer, and a page that drew it is walked again once they are here.
 */
export const helpersComing = (): Promise<boolean> | undefined => coming;

/** Loads the code of these helpers, where a release left it out of its core and it is not here yet. Nothing when all are here. */
export function loadHelpers(names: Iterable<string>): Promise<boolean> | undefined {
  const asked = askHelpers(names);
  if (asked === undefined) return undefined;
  const all: Promise<boolean> = Promise.all([coming ?? false, asked]).then(came => {
    if (coming === all) coming = undefined;
    return came.includes(true);
  });
  coming = all;
  return all;
}

/** The helpers a part of a definition names, wherever in it they are, with those the steps of the site's own `cards` name. */
export function* helpersIn(value: unknown, cards: Readonly<Record<string, HelperCard>> = {}, seen: Set<string> = new Set()): Generator<string> {
  if (typeof value !== 'object' || value === null) return;
  const { via } = value as { via?: unknown };
  if (typeof via === 'string' && !seen.has(via)) {
    seen.add(via);
    yield via;
    if (Object.hasOwn(cards, via)) yield* helpersIn(cards[via], cards, seen);
  }
  for (const inner of Object.values(value)) yield* helpersIn(inner, cards, seen);
}

/** Whether a name is one of the site's own helpers (0084). A shipped name is always the product's. */
export const isOwn = (name: string, cards: Readonly<Record<string, HelperCard>> = {}): boolean => !Object.hasOwn(HELPERS, name) && Object.hasOwn(cards, name) && cards[name]?.steps !== undefined;

/**
 * Works out one value that goes through a site's own helper, with a limit on the work in it. Past that it gives nothing, and
 * the rest of the page draws. A value inside it shares the limit, or nesting would have none.
 */
export function oneValue(name: string, work: () => unknown): unknown {
  if (isCounting()) return work();
  try {
    return withWork(BIND_WORK, work);
  } catch (problem) {
    if (!(problem instanceof TooMuchWork)) throw problem;
    const page = currentPage();
    sayOnce(`the helper "${name}"${page === undefined ? '' : ` on the page "${page}"`} was handed more than it may work through, so it gives nothing there. Hand it shorter lists and words, or ask a backend, with a call, for the answer.`);
    return null;
  }
}

/**
 * Passes a value through a named helper: the product's by its code, or one of the site's own `cards` by its steps (0084).
 * One of the site's that cannot run, or that does more work than it may, gives nothing, and the rest of the page draws. That is
 * said once, and never with the value. A name with neither code nor steps is a mistake the check should have caught.
 */
export function runHelper(name: string, value: unknown, args: Readonly<Record<string, unknown>>, language = 'en', cards: Readonly<Record<string, HelperCard>> = {}): unknown {
  if (Object.hasOwn(HELPERS, name)) return operate(name, value, args, language);
  if (loadHelpers([name]) !== undefined) return undefined;
  if (!isOwn(name, cards)) throw new Error(`There is no helper named "${name}".`);
  return oneValue(name, () => {
    try {
      return runSteps(name, value, args, language, cards, operate, spend);
    } catch (problem) {
      if (problem instanceof TooMuchWork) throw problem;
      // A step was handed the nothing of one that is not here yet.
      if (coming !== undefined) return null;
      sayOnce(`the helper "${name}" could not run, so it gives nothing: ${problem instanceof StepsRefused ? problem.message : 'one of its steps failed on what it was handed'}.`);
      return null;
    }
  });
}

/** One of the product's operations. What it does is counted where a limit is set. */
export const operate = (name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string): unknown => {
  spend(1);
  newOperation();
  const code = (HELPERS as Readonly<Record<string, HelperCode>>)[name];
  if (code === undefined) loadHelpers([name]);
  return code?.(value, args, language);
};
