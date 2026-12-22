import { isSafeAddress, isSitePath } from './address.ts';
import { firstRefused, readDay, readUnavailable } from './blocks/dates.ts';
import { currentDefinition } from './defaults.ts';

/** The most pages a list may say it has. More than this is a mistake, and draws no links. */
const MOST_PAGES = 1_000_000;
/** Refused addresses already said on the console, so one wrong bound value is said once, not on every draw. */
const said = new Set<string>();
/** The most refused addresses kept and said, so a stream of different bad values cannot grow memory or flood the console. */
const MOST_SAID = 50;
import { runSteps } from '@inregister/definition/steps';
import type { Helper, ShippedHelper } from '@inregister/definition';

/**
 * The code behind one named helper: the value it is passed, its args, and the page's language, which only the helpers that
 * order words read (0074). It must be pure.
 */
export type HelperCode = (value: unknown, args: Readonly<Record<string, unknown>>, language: string) => unknown;

/**
 * A value as words, for a name, a key or a tone. Only a plain value has any: `String` runs a group's own `toString`, and a
 * backend may answer with a field of that name, which would throw while the page is drawn.
 */
const nameOf = (value: unknown): string => (typeof value === 'object' && value !== null ? '' : String(value));

/** A value as a number, or not one. A list or a group is not one, for the same reason. */
const asNumber = (value: unknown): number => (typeof value === 'object' && value !== null ? Number.NaN : Number(value));

/** Plain data only: the same text, number or yes/no, or lists and groups that hold the same things. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Readonly<Record<string, unknown>>;
  const right = b as Readonly<Record<string, unknown>>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && same(left[key], right[key]));
}

/** A part of `join`: words as they are, a number as its digits, anything else as nothing. */
const words = (value: unknown): string => (typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');

/** The key of an item of a list, as words, or nothing when it has none. */
const keyOf = (item: unknown): string | undefined => (typeof item === 'object' && item !== null && Object.hasOwn(item, 'key') ? nameOf((item as { key: unknown }).key) : undefined);

/** A list as it is, or an empty one for anything else, so a value left out is a list with nothing in it. */
const listOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? (value as unknown[]) : []);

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

/** A finite number, or nothing. A number written as words is not a number here. */
const numberOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** A value a list has nothing to say about: left out, null, empty words, an empty list or not a number (0074). */
const missing = (value: unknown): boolean => value === undefined || value === null || value === '' || Number.isNaN(value) || (Array.isArray(value) && value.length === 0);

/** A field of an item, by its name: only the item's own, never `constructor` or what every object has. */
const fieldOf = (item: unknown, name: string): unknown => (typeof item === 'object' && item !== null && Object.hasOwn(item, name) ? (item as Record<string, unknown>)[name] : undefined);

/** One name or a list of names, as a list. */
const namesOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? (value as unknown[]) : [value]);

/** Words as they are compared when the letter case is not to matter. */
const folded = (value: unknown): string => words(value).normalize('NFC').toLowerCase();

/** A number typed by a person: digits, commas only between groups of three, a full stop, and k or m at the end. */
const TYPED_NUMBER = /^(-?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d+)?([km]?)$/i;

function typedNumber(value: unknown, signs?: (sign: string) => boolean): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const found = typeof value === 'string' ? TYPED_NUMBER.exec(signs === undefined ? value.trim() : unsigned(value.trim(), signs)) : null;
  if (found === null) return null;
  const [, sign = '', whole = '', part = '', suffix = ''] = found;
  if (whole === '' && part === '') return null;
  // Read as one number with its power of ten, so 1.005k is 1005 and not 1004.9999.
  const power = suffix === '' ? '' : suffix.toLowerCase() === 'k' ? 'e3' : 'e6';
  const number = Number(`${sign}${whole.replaceAll(',', '')}${part}${power}`);
  return Number.isFinite(number) ? number : null;
}

/** A money sign before the number, with a minus on either side of it: letters with a currency symbol, or letters alone (CHF). */
const LEADING_SIGN = /^(-?)\s*([\p{L}.]*\p{Sc}|\p{L}{2,}\.?)\s*/u;

/** The words without a leading money sign the given test allows. Anything else is left as typed, so it does not read. */
function unsigned(text: string, allowed: (sign: string) => boolean): string {
  return text.replace(LEADING_SIGN, (all: string, minus: string, sign: string) => (allowed(sign) ? minus : all));
}

/** Which money signs a currency arg allows (#355): `any` currency symbol, or those the page's language writes for one currency. */
function moneySigns(currency: unknown, language: string): ((sign: string) => boolean) | undefined {
  if (typeof currency !== 'string' || currency === '') return undefined;
  if (currency === 'any') return sign => /\p{Sc}$/u.test(sign);
  try {
    const written = (['symbol', 'narrowSymbol'] as const).map(currencyDisplay =>
      new Intl.NumberFormat(language, { style: 'currency', currency, currencyDisplay }).formatToParts(0).find(part => part.type === 'currency')?.value,
    );
    return sign => written.includes(sign);
  } catch {
    // Not a currency code: no sign is read.
    return undefined;
  }
}

/** Whether one item passes one test (0074). A test with nothing to compare with is off, and every item passes it. */
function passes(item: unknown, field: string, is: unknown, to: unknown): boolean {
  if (missing(to)) return true;
  const held = fieldOf(item, field);
  switch (is) {
    case 'at-least':
    case 'at-most': {
      const bound = numberOf(to);
      if (bound === undefined) return true;
      const number = numberOf(held);
      return number !== undefined && (is === 'at-least' ? number >= bound : number <= bound);
    }
    case 'equals':
      return same(held, to);
    case 'one-of':
      return namesOf(to).some(name => same(held, name));
    case 'not-one-of':
      return !namesOf(to).some(name => same(held, name));
    case 'has':
      return Array.isArray(held) && namesOf(to).every(name => (held as unknown[]).some(one => same(one, name)));
    case 'contains': {
      const wanted = folded(to).trim();
      return wanted === '' || folded(held).includes(wanted);
    }
    case 'filled':
      return to !== true || (!missing(held) && held !== false);
    default:
      return false;
  }
}

/** The order of words in each language, made once. */
const collators = new Map<string, Intl.Collator>();

function collatorFor(language: string): Intl.Collator {
  let collator = collators.get(language);
  if (collator === undefined) {
    collator = new Intl.Collator(language, { numeric: true });
    collators.set(language, collator);
  }
  return collator;
}

/** Numbers by size, then everything else as words in the language's order (0074). */
function inOrder(language: string): (one: unknown, other: unknown) => number {
  const collator = collatorFor(language);
  const size = (value: unknown): number | undefined => (typeof value === 'boolean' ? Number(value) : numberOf(value));
  return (one, other) => {
    const left = size(one);
    const right = size(other);
    if (left !== undefined && right !== undefined) return left - right;
    if (left !== undefined || right !== undefined) return left !== undefined ? -1 : 1;
    return collator.compare(nameOf(one), nameOf(other));
  };
}

/** How many items are on a page: a whole number above 0, else 0, which is every item on one page. */
const pageSize = (size: unknown): number => {
  const wanted = typeof size === 'number' || typeof size === 'string' ? Number(size) : Number.NaN;
  return Number.isSafeInteger(wanted) && wanted > 0 ? wanted : 0;
};

/** The pages of a long list: the runs of page numbers that are drawn, and whether a gap sits before and after the middle run. */
function pageRuns(current: number, count: number): { first: number[]; middle: number[]; last: number[]; gapStart: boolean; gapEnd: boolean } {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  // Seven places once there are more pages than that, so the row keeps its width as the person moves.
  if (count <= 7) return { first: range(1, count), middle: [], last: [], gapStart: false, gapEnd: false };
  if (current <= 4) return { first: range(1, 5), middle: [], last: [count], gapStart: false, gapEnd: true };
  if (current >= count - 3) return { first: [1], middle: [], last: range(count - 4, count), gapStart: true, gapEnd: false };
  return { first: [1], middle: [current - 1, current, current + 1], last: [count], gapStart: true, gapEnd: true };
}

/**
 * The web's code for every helper the product ships. A site's own helper has none: it is steps, each one of these (0084).
 *
 * The definition holds each helper's name, shapes and worked cases (`helpers.json`).
 * `satisfies` makes a helper with no code here a type error, and the test runs every worked case against this code.
 */
export const HELPERS = {
  equals: (value, args) => same(value, args['to']),
  // The same hash on every platform: multiply by 31 and add each character's code, in 32 bits, then take the remainder of 8.
  'tone-for': value => {
    let hash = 0;
    for (const character of nameOf(value)) hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
    return `data-${(hash % 8) + 1}`;
  },
  // Left out (nothing, or no value at all) or empty words give the other value; any other value, even 0 or false, is kept.
  or: (value, args) => (value === undefined || value === null || value === '' ? args['else'] : value),
  // The same as `equals`, then one of two values.
  match: (value, args) => (same(value, args['to']) ? args['then'] : args['else']),
  // Words and numbers with a space between them; a part left out or empty is skipped.
  join: (value, args) => [value, args['with'], args['then'], args['last']].map(words).filter(part => part !== '').join(' '),
  // Places count from 1. A place outside the list leaves it as it was.
  moved: (value, args) => {
    const list = Array.isArray(value) ? [...(value as unknown[])] : [];
    const from = asNumber(args['from']) - 1;
    const to = asNumber(args['to']) - 1;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    return list;
  },
  // Items whose key is in `by`, in that order, then the rest in their own order.
  ordered: (value, args) => {
    const list = Array.isArray(value) ? (value as unknown[]) : [];
    const by = Array.isArray(args['by']) ? (args['by'] as unknown[]).map(nameOf) : [];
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
  'page-window': (value, args) => {
    // Only a whole number of pages, up to a cap: Infinity, 1e308, NaN, a negative or a fraction draws no links.
    const wanted = typeof args['count'] === 'number' || typeof args['count'] === 'string' ? Number(args['count']) : Number.NaN;
    const count = Number.isSafeInteger(wanted) && wanted >= 1 && wanted <= MOST_PAGES ? wanted : 0;
    const asked = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
    const current = count === 0 ? 0 : Math.min(count, Math.max(1, Number.isSafeInteger(asked) ? asked : 1));
    // Only a path on this site: a script, data or another site's address draws no links at all.
    const base = typeof args['to'] === 'string' && isSitePath(args['to']) ? args['to'] : undefined;
    if (base === undefined) {
      const refused = nameOf(args['to']).slice(0, 80);
      if (said.size < MOST_SAID && !said.has(refused)) {
        said.add(refused);
        console.warn(`InRegisterAi: page-window left out the address ${JSON.stringify(refused)}. Only a path on this site, starting with one /, is used.`);
      }
      return [];
    }
    // The label is the number itself: the page shows it through a formatter, so a language with its own digits writes them (0067).
    const link = (page: number): { key: string; label: number; to: string } => ({ key: String(page), label: page, to: `${base}${page}` });
    const runs = pageRuns(current, count);
    switch (args['part']) {
      case 'first':
        return runs.first.map(link);
      case 'middle':
        return runs.middle.map(link);
      case 'last':
        return runs.last.map(link);
      case 'gap-start':
        return runs.gapStart ? [{ key: 'gap-start' }] : [];
      case 'gap-end':
        return runs.gapEnd ? [{ key: 'gap-end' }] : [];
      case 'previous':
        return current > 1 ? [{ key: 'previous', to: `${base}${current - 1}` }] : [];
      case 'next':
        return current > 0 && current < count ? [{ key: 'next', to: `${base}${current + 1}` }] : [];
      // At an end the way on is not there, but its place can be: the previous before page 1 and the next after the last page.
      case 'previous-off':
        return current === 1 ? [{ key: 'previous-off' }] : [];
      case 'next-off':
        return current > 0 && current === count ? [{ key: 'next-off' }] : [];
      default:
        return [];
    }
  },
  // A grid's rows: by one column (numbers as numbers, words by their letters, ties in their order), then one page of them.
  'grid-rows': (value, args) => {
    const rows = Array.isArray(value) ? [...(value as unknown[])] : [];
    const columns = Array.isArray(args['columns']) ? (args['columns'] as unknown[]) : [];
    const by = nameOf(args['by'] ?? '');
    const at = by === '' ? -1 : columns.findIndex(column => keyOf(column) === by);
    const turn = args['direction'] === 'ascending' ? 1 : args['direction'] === 'descending' ? -1 : 0;
    const cell = (row: unknown): unknown => (typeof row === 'object' && row !== null && Array.isArray((row as { cells?: unknown }).cells) ? (row as { cells: unknown[] }).cells[at] : undefined);
    const compare = (a: unknown, b: unknown): number => {
      if (typeof a === 'number' && typeof b === 'number') return a - b;
      const left = words(a);
      const right = words(b);
      return left < right ? -1 : left > right ? 1 : 0;
    };
    const ordered = at < 0 || turn === 0 ? rows : rows.map((row, index) => ({ row, index })).sort((a, b) => turn * compare(cell(a.row), cell(b.row)) || a.index - b.index).map(one => one.row);
    const size = pageSize(args['size']);
    const pages = size === 0 ? 1 : Math.max(1, Math.ceil(ordered.length / size));
    const page = Math.min(pages, Math.max(1, Math.trunc(asNumber(args['page'])) || 1));
    const shown = size === 0 ? ordered : ordered.slice((page - 1) * size, page * size);
    switch (args['part']) {
      case 'rows':
        return shown;
      case 'keys':
        return shown.flatMap(row => (keyOf(row) === undefined ? [] : [keyOf(row) as string]));
      default:
        return [];
    }
  },
  holds: (value, args) => (Array.isArray(value) ? (value as unknown[]).some(one => same(one, args['item'])) : false),
  toggled: (value, args) => {
    const list = Array.isArray(value) ? (value as unknown[]) : [];
    return list.some(one => same(one, args['item'])) ? list.filter(one => !same(one, args['item'])) : [...list, args['item']];
  },
  'grid-pages': (value, args) => {
    const rows = Array.isArray(value) ? (value as unknown[]) : [];
    const size = pageSize(args['size']);
    return size === 0 ? 1 : Math.max(1, Math.ceil(rows.length / size));
  },
  'holds-all': (value, args) => {
    const list = Array.isArray(value) ? (value as unknown[]) : [];
    const all = Array.isArray(args['all']) ? (args['all'] as unknown[]) : [];
    return all.length > 0 && all.every(holding(list).has);
  },
  'holds-part': (value, args) => {
    const list = Array.isArray(value) ? (value as unknown[]) : [];
    const all = Array.isArray(args['all']) ? (args['all'] as unknown[]) : [];
    const held = all.filter(holding(list).has).length;
    return held > 0 && held < all.length;
  },
  // Why a day, or the days from `from` to it, cannot be picked (0086). A half typed or missing day is not refused here.
  'day-refusal': (value, args) => {
    const day = readDay(value);
    const from = readDay(args['from']);
    if (day === '' || (from !== '' && from > day)) return '';
    return firstRefused(from === '' ? day : from, day, readUnavailable(args['in']))?.reason ?? '';
  },
  // Held between page 1 and the last; a page that is not a number is page 1.
  'page-step': (value, args) => {
    const count = Math.max(1, Math.trunc(asNumber(args['count'])) || 1);
    const from = Math.trunc(asNumber(value)) || 1;
    return Math.min(count, Math.max(1, from + (Math.trunc(asNumber(args['by'])) || 0)));
  },
  'place-of': (value, args) => {
    const list = Array.isArray(args['in']) ? (args['in'] as unknown[]) : [];
    if (value === '' || value === undefined || value === null) return 0;
    const at = list.findIndex(item => keyOf(item) === nameOf(value));
    return at < 0 ? 0 : at + 1 + Math.max(0, Math.trunc(asNumber(args['after'])) || 0);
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
    return args['filled'] === true ? items.filter(item => !missing(item) && item !== false).length : items.length;
  },
  // The list operations of 0074: they look at a field of each item, by its name.
  where: (value, args) => {
    const tests = listOf(args['tests']).map(test => ({ field: nameOf(fieldOf(test, 'field')), is: fieldOf(test, 'is'), to: fieldOf(test, 'to') }));
    // Tests that are off are left out first, so a long list is not asked about them.
    const on = tests.filter(test => !missing(test.to));
    return listOf(value).filter(item => on.every(test => passes(item, test.field, test.is, test.to)));
  },
  sorted: (value, args, language) => {
    const list = listOf(value);
    const by = nameOf(args['by'] ?? '');
    const turn = args['direction'] === 'ascending' ? 1 : args['direction'] === 'descending' ? -1 : 0;
    if (by === '' || turn === 0) return [...list];
    const compare = inOrder(language);
    return list
      .map((item, index) => ({ item, index, field: fieldOf(item, by) }))
      .sort((one, other) => {
        const none = Number(missing(one.field)) - Number(missing(other.field));
        if (none !== 0) return none;
        return (missing(one.field) ? 0 : turn * compare(one.field, other.field)) || one.index - other.index;
      })
      .map(one => one.item);
  },
  values: (value, args, language) => {
    const name = nameOf(args['field']);
    const found = new Set<unknown>();
    for (const item of listOf(value)) for (const one of namesOf(fieldOf(item, name))) if (!missing(one)) found.add(one);
    return [...found].sort(inOrder(language));
  },
  'read-number': (value, args, language) => {
    const number = typedNumber(value, moneySigns(args['currency'], language));
    if (args['part'] !== 'unreadable') return number;
    return number === null && value !== undefined && value !== null && nameOf(value).trim() !== '';
  },
  taken: (value, args) => {
    const list = listOf(value);
    const from = args['from'] === undefined ? 1 : Math.trunc(asNumber(args['from']));
    const count = args['count'] === undefined ? list.length : Math.trunc(asNumber(args['count']));
    if (!Number.isFinite(from) || !Number.isFinite(count) || from < 1 || count < 1) return [];
    return list.slice(from - 1, from - 1 + count);
  },
  total: value => listOf(value).reduce<number>((sum, item) => sum + (numberOf(item) ?? 0), 0),
  at: (value, args) => {
    const key = args['key'];
    if (Array.isArray(value)) return (value as unknown[]).find(item => keyOf(item) !== undefined && same(identity(item), identity(key))) ?? null;
    if (typeof value === 'object' && value !== null && typeof key === 'string' && Object.hasOwn(value, key)) return (value as Record<string, unknown>)[key];
    return null;
  },
  'with-field': (value, args) => {
    const group = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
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
} as const satisfies Readonly<Record<ShippedHelper, HelperCode>>;

/** The site's helpers already said on the console, so one that fails on every row is said once. */
const failed = new Set<string>();

/**
 * Passes a value through a named helper: the product's by its code, or one of the site's own `cards` by its steps (0084).
 * One of the site's that cannot run gives nothing, and the rest of the page draws. It is said once, by name: never the value.
 * A name with neither is a mistake the check should have caught.
 */
export function runHelper(name: string, value: unknown, args: Readonly<Record<string, unknown>>, language = 'en', cards: Readonly<Record<string, Helper>> = {}): unknown {
  const code: HelperCode | undefined = Object.hasOwn(HELPERS, name) ? HELPERS[name as ShippedHelper] : undefined;
  if (code !== undefined) return code(value, args, language);
  if (!Object.hasOwn(cards, name) || cards[name]?.steps === undefined) throw new Error(`There is no helper named "${name}".`);
  try {
    return runSteps(name, value, args, language, cards, runHelper);
  } catch (problem) {
    if (failed.size < MOST_SAID && !failed.has(name)) {
      failed.add(name);
      console.error(`InRegisterAi: the helper "${name}" could not run, so it gives nothing: ${problem instanceof Error ? problem.message : 'an error'}.`);
    }
    return null;
  }
}
