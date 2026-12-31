import type { Helper, ShippedHelper } from '@inregister/definition';
import { runSteps, StepsRefused } from '@inregister/definition/steps';
import { isSafeAddress, isSitePath } from './address.ts';
import { closedReason } from '@inregister/definition/constraints';
import { compareText } from './compare-text.ts';
import { addDays, addMonths, daysBetween, firstWeekday, isoWeek, monthOf, readDay, readMonth, readUnavailable, weekdayOf } from './blocks/dates.ts';
import { currentDefinition, currentPage } from './defaults.ts';
import { BIND_WORK, isCounting, spend, TooMuchWork, withWork } from './work.ts';

/** A helper as a page has it: without what is only for the check and for readers (0143). */
export type HelperCard = Omit<Helper, 'purpose' | 'cases'>;

/** The furthest `date-add` moves a day, in its own units. */
const MOST_DATE_STEPS = 100_000;

/** The most pages a list may say it has. More than this is a mistake, and draws no links. */
const MOST_PAGES = 1_000_000;

/** What the helpers have said on the console, each once and not on every draw. Never a value: it may be a visitor's. */
const said = new Set<string>();
/** The most things said, so a site with many wrong helpers cannot flood the console. */
const MOST_SAID = 50;
function sayOnce(message: string, how: 'warn' | 'error' = 'error'): void {
  if (said.size >= MOST_SAID || said.has(message)) return;
  said.add(message);
  console[how](`InRegisterAi: ${message}`);
}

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

/** The names of the fields of each group compared in one operation, read once: a wide group is slow to read. */
let fields = new WeakMap<object, readonly string[]>();
function fieldsOf(group: object): readonly string[] {
  let names = fields.get(group);
  if (names === undefined) {
    names = Object.keys(group);
    spend(names.length);
    fields.set(group, names);
  }
  return names;
}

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

/** Words that are read letter by letter. */
function letters(text: string): string {
  spend(1 + text.length);
  return text;
}

/** A part of `join`: words as they are, a number as its digits, anything else as nothing. */
const words = (value: unknown): string => (typeof value === 'string' ? letters(value).trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');

/** The key of an item of a list, as words, or nothing when it has none. */
const keyOf = (item: unknown): string | undefined => (typeof item === 'object' && item !== null && Object.hasOwn(item, 'key') ? nameOf((item as { key: unknown }).key) : undefined);

/** A list as it is, or an empty one for anything else, so a value left out is a list with nothing in it. */
function listOf(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) return [];
  spend(value.length);
  return value as unknown[];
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

/** A finite number, or nothing. A number written as words is not a number here. */
const numberOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** A value a list has nothing to say about: left out, null, empty words, an empty list or not a number (0074). */
const missing = (value: unknown): boolean => value === undefined || value === null || value === '' || Number.isNaN(value) || (Array.isArray(value) && value.length === 0);

/** A field of an item, by its name: only the item's own, never `constructor` or what every object has. */
const fieldOf = (item: unknown, name: string): unknown => (typeof item === 'object' && item !== null && Object.hasOwn(item, name) ? (item as Record<string, unknown>)[name] : undefined);

/** The numbers of a list added up, or of one field of its items when a field is named. What is not a number counts as nothing. */
function sumOf(list: readonly unknown[], field: string): number {
  if (field !== '') spend(list.length);
  return list.reduce<number>((sum, item) => sum + (numberOf(field === '' ? item : fieldOf(item, field)) ?? 0), 0);
}

/** What `join` may put between its parts, by name, so no page types one. */
const SEPARATORS: Readonly<Record<string, string>> = { space: ' ', none: '', hyphen: '-', comma: ', ', slash: '/', dash: ' – ', dot: ' · ' };

/** The numbers of a list, or of one field of its items when a field is named. What is not a number is left out (0178). */
function numbersOf(list: readonly unknown[], field: string): readonly number[] {
  if (field !== '') spend(list.length);
  return list.flatMap(item => numberOf(field === '' ? item : fieldOf(item, field)) ?? []);
}

/** The day of the week a week may be said to start on, from 0 for Sunday. */
const WEEKDAYS: Readonly<Record<string, number>> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

/** The days of the week or month that holds a day or a month (0178). */
function daysOf(value: unknown, args: Readonly<Record<string, unknown>>, language: string): readonly { key: string; date: string; outside: boolean }[] {
  const month = readMonth(value);
  const day = month === '' ? readDay(value) : `${month}-01`;
  if (day === '') return [];
  // Some six weeks of days, each a little group.
  spend(200);
  const named = nameOf(args['first'] ?? '');
  const first = Object.hasOwn(WEEKDAYS, named) ? (WEEKDAYS[named] as number) : firstWeekday(language);
  const before = (date: string): number => (weekdayOf(date) - first + 7) % 7;
  const run = (from: string, count: number, inside: string): { key: string; date: string; outside: boolean }[] =>
    Array.from({ length: count }, (_, index) => {
      const date = addDays(from, index);
      return { key: date, date, outside: inside !== '' && monthOf(date) !== inside };
    });
  if (args['of'] === 'week') return run(addDays(day, -before(day)), 7, '');
  if (args['of'] !== 'month') return [];
  const start = `${monthOf(day)}-01`;
  const length = daysBetween(start, addMonths(start, 1));
  if (args['whole'] !== true) return run(start, length, monthOf(day));
  const lead = before(start);
  return run(addDays(start, -lead), Math.ceil((lead + length) / 7) * 7, monthOf(day));
}

/** One name or a list of names, as a list. */
const namesOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? listOf(value) : [value]);

/** Words as they are compared when the letter case is not to matter. */
const folded = (value: unknown): string => words(value).normalize('NFC').toLowerCase();

/** A number typed by a person: digits, commas only between groups of three, a full stop, and k or m at the end. */
const TYPED_NUMBER = /^(-?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d+)?([km]?)$/i;

function typedNumber(value: unknown, signs?: (sign: string) => boolean): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const found = typeof value === 'string' ? TYPED_NUMBER.exec(signs === undefined ? letters(value).trim() : unsigned(letters(value).trim(), signs)) : null;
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

/** The most things of one kind kept once made: a page has a language or two, and more would only fill memory. */
const MOST_KEPT = 20;

/** What was made for this name, or makes it. The oldest goes when there are too many. */
function keptIn<T>(kept: Map<string, T>, name: string, make: () => T): T {
  const known = kept.get(name);
  if (known !== undefined) return known;
  // As dear as looking at some thousands of items.
  spend(5000);
  const made = make();
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value as string);
  kept.set(name, made);
  return made;
}

/** The order of words in each language, made once. */
const collators = new Map<string, Intl.Collator>();

/** The signs each language writes for a currency, made once: asking for them is slow. */
const signsOf = new Map<string, readonly (string | undefined)[]>();

/** Which money signs a currency arg allows (#355): `any` currency symbol, or those the page's language writes for one currency. */
function moneySigns(currency: unknown, language: string): ((sign: string) => boolean) | undefined {
  if (typeof currency !== 'string' || currency === '') return undefined;
  if (currency === 'any') return sign => /\p{Sc}$/u.test(sign);
  try {
    const written = keptIn(signsOf, `${language} ${currency}`, () =>
      (['symbol', 'narrowSymbol'] as const).map(currencyDisplay => new Intl.NumberFormat(language, { style: 'currency', currency, currencyDisplay }).formatToParts(0).find(part => part.type === 'currency')?.value),
    );
    return sign => written.includes(sign);
  } catch {
    // Not a currency code: no sign is read.
    return undefined;
  }
}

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
    case 'filled':
      return held => to !== true || (!missing(held) && held !== false);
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

/** How many items are on a page: a whole number above 0, else 0, which is every item on one page. */
const pageSize = (size: unknown): number => {
  const wanted = typeof size === 'number' || typeof size === 'string' ? Number(size) : Number.NaN;
  return Number.isSafeInteger(wanted) && wanted > 0 ? wanted : 0;
};

/** The pages of a long list: the runs of page numbers that are drawn, and whether a gap sits before and after the middle run. */
function pageRuns(current: number, count: number, run: 4 | 5): { first: number[]; middle: number[]; last: number[]; gapStart: boolean; gapEnd: boolean } {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  // `run` is how many pages an end shows. With five there are seven places once there are more pages than that, so the row
  // keeps its width as the person moves. With four every page is shown up to five.
  if (count <= (run === 5 ? 7 : 5)) return { first: range(1, count), middle: [], last: [], gapStart: false, gapEnd: false };
  if (current < run) return { first: range(1, run), middle: [], last: [count], gapStart: false, gapEnd: true };
  if (current > count - run + 1) return { first: [1], middle: [], last: range(count - run + 1, count), gapStart: true, gapEnd: false };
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
    const joined = [value, args['with'], args['then'], args['last']].map(words).filter(part => part !== '').join(Object.hasOwn(SEPARATORS, between) ? SEPARATORS[between] : ' ');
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
  'page-window': (value, args) => {
    // Only a whole number of pages, up to a cap: Infinity, 1e308, NaN, a negative or a fraction draws no links.
    const wanted = typeof args['count'] === 'number' || typeof args['count'] === 'string' ? Number(args['count']) : Number.NaN;
    const count = Number.isSafeInteger(wanted) && wanted >= 1 && wanted <= MOST_PAGES ? wanted : 0;
    const asked = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
    const current = count === 0 ? 0 : Math.min(count, Math.max(1, Number.isSafeInteger(asked) ? asked : 1));
    // Only a path on this site: a script, data or another site's address draws no links at all.
    const base = typeof args['to'] === 'string' && isSitePath(args['to']) ? args['to'] : undefined;
    if (base === undefined) {
      sayOnce('page-window was handed an address it cannot use, so it draws no links. Only a path on this site, starting with one /, is used.', 'warn');
      return [];
    }
    spend(8 * base.length);
    // The label is the number itself: the page shows it through a formatter, so a language with its own digits writes them (0067).
    const link = (page: number): { key: string; label: number; page: number; to: string } => ({ key: String(page), label: page, page, to: `${base}${page}` });
    const runs = pageRuns(current, count, asNumber(args['run']) === 4 ? 4 : 5);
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
        return current > 1 ? [{ key: 'previous', page: current - 1, to: `${base}${current - 1}` }] : [];
      case 'next':
        return current > 0 && current < count ? [{ key: 'next', page: current + 1, to: `${base}${current + 1}` }] : [];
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
    const rows = [...listOf(value)];
    const columns = listOf(args['columns']);
    const by = nameOf(args['by'] ?? '');
    const at = by === '' ? -1 : columns.findIndex(column => keyOf(column) === by);
    const turn = args['direction'] === 'ascending' ? 1 : args['direction'] === 'descending' ? -1 : 0;
    const cell = (row: unknown): unknown => (typeof row === 'object' && row !== null && Array.isArray((row as { cells?: unknown }).cells) ? (row as { cells: unknown[] }).cells[at] : undefined);
    const compare = (a: unknown, b: unknown): number => {
      spend(4);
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
  holds: (value, args) => listOf(value).some(one => same(one, args['item'])),
  toggled: (value, args) => {
    const list = listOf(value);
    return list.some(one => same(one, args['item'])) ? list.filter(one => !same(one, args['item'])) : [...list, args['item']];
  },
  'grid-pages': (value, args) => {
    const rows = Array.isArray(value) ? (value as unknown[]) : [];
    const size = pageSize(args['size']);
    return size === 0 ? 1 : Math.max(1, Math.ceil(rows.length / size));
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
  // Why a day, or the days from `from` to it, cannot be picked (0086). A half typed or missing day is not refused here. The
  // `open-day` rule judges it (0157), so a day refused as it is typed is one the constraint refuses, and for the same reason.
  'day-refusal': (value, args) => {
    // Each is read as a day, twice.
    spend(40 * listOf(args['in']).length);
    return closedReason({ days: readUnavailable(args['in']), from: 'from' }, value, { from: args['from'] }) ?? '';
  },
  // The first or last record a page shows, for a line such as "11-20 of 95". Both are 0 when there is nothing to show.
  'page-range': (value, args) => {
    const size = pageSize(args['size']);
    const total = Math.max(0, Math.trunc(asNumber(args['total'])) || 0);
    const last = args['end'] === 'last';
    if (total === 0) return 0;
    if (size === 0) return last ? total : 1;
    const page = Math.min(Math.max(1, Math.trunc(asNumber(value)) || 1), Math.ceil(total / size));
    return last ? Math.min(total, page * size) : (page - 1) * size + 1;
  },
  // Held between page 1 and the last; a page that is not a number is page 1.
  'page-step': (value, args) => {
    const count = Math.max(1, Math.trunc(asNumber(args['count'])) || 1);
    const from = Math.trunc(asNumber(value)) || 1;
    return Math.min(count, Math.max(1, from + (Math.trunc(asNumber(args['by'])) || 0)));
  },
  'place-of': (value, args) => {
    if (value === '' || value === undefined || value === null) return 0;
    const at = listOf(args['in']).findIndex(item => keyOf(item) === nameOf(value));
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
  grouped: (value, args) => {
    const by = nameOf(args['by'] ?? '');
    const groups = new Map<string, unknown[]>();
    for (const item of listOf(value)) {
      const held = fieldOf(item, by);
      // Each item is in one group, so a list or a group of fields is no name to group by.
      const key = missing(held) ? '' : nameOf(held);
      spend(1 + (key.length >> 6));
      const group = groups.get(key);
      if (group === undefined) groups.set(key, [item]);
      else group.push(item);
    }
    const rest = groups.get('');
    groups.delete('');
    if (rest !== undefined) groups.set('', rest);
    const total = nameOf(args['total'] ?? '');
    return [...groups].map(([key, items]) => (total === '' ? { key, items } : { key, items, total: sumOf(items, total) }));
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
  total: (value, args) => sumOf(listOf(value), nameOf(args['of'] ?? '')),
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
  'date-add': (value, args) => {
    const day = readDay(value);
    const by = Math.trunc(asNumber(args['by']));
    // A step past some thousands of years is no day.
    if (day === '' || !Number.isFinite(by) || Math.abs(by) > MOST_DATE_STEPS) return '';
    const unit = args['unit'];
    return readDay(unit === 'month' ? addMonths(day, by) : unit === 'year' ? addMonths(day, 12 * by) : addDays(day, unit === 'week' ? 7 * by : by));
  },
  'date-test': (value, args) => {
    const day = readDay(value);
    const than = readDay(args['than']);
    if (day === '' || than === '') return false;
    switch (args['is']) {
      case 'before':
        return day < than;
      case 'on-or-before':
        return day <= than;
      case 'same':
        return day === than;
      case 'on-or-after':
        return day >= than;
      case 'after':
        return day > than;
      default:
        return false;
    }
  },
  'date-part': (value, args) => {
    const month = readMonth(value);
    const day = readDay(value);
    const held = month === '' ? monthOf(day) : month;
    switch (args['part']) {
      case 'year':
        return held.slice(0, 4);
      case 'month':
        return held;
      case 'month-of-year':
        return held.slice(5);
      case 'day':
        return day === '' ? '' : String(Number(day.slice(8)));
      case 'weekday':
        return day === '' ? '' : String(((weekdayOf(day) + 6) % 7) + 1);
      case 'week':
        return day === '' ? '' : String(isoWeek(day));
      default:
        return '';
    }
  },
  'date-days': daysOf,
  // Words or nothing on each side; a number or a group has no lines to compare.
  'text-changes': (value, args) => compareText(typeof value === 'string' ? letters(value) : '', typeof args['with'] === 'string' ? letters(args['with']) : '', spend),
} as const satisfies Readonly<Record<ShippedHelper, HelperCode>>;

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
  if (!isOwn(name, cards)) throw new Error(`There is no helper named "${name}".`);
  return oneValue(name, () => {
    try {
      return runSteps(name, value, args, language, cards, operate, spend);
    } catch (problem) {
      if (problem instanceof TooMuchWork) throw problem;
      sayOnce(`the helper "${name}" could not run, so it gives nothing: ${problem instanceof StepsRefused ? problem.message : 'one of its steps failed on what it was handed'}.`);
      return null;
    }
  });
}

/** One of the product's operations. What it does is counted where a limit is set. */
export const operate = (name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string): unknown => {
  spend(1);
  // What was read of a group holds for this operation: a page may change its data before the next.
  fields = new WeakMap();
  return (HELPERS as Readonly<Record<string, HelperCode>>)[name]?.(value, args, language);
};
