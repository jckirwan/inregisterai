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
/** The most links the `all` part of page-window writes. */
const MOST_ALL = 500;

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
const SEPARATORS: Readonly<Record<string, string>> = { space: ' ', none: '', hyphen: '-', comma: ', ', slash: '/', dash: ' – ', dot: ' · ', colon: ':' };

/** The numbers of a list, or of one field of its items when a field is named. What is not a number is left out (0178). */
function numbersOf(list: readonly unknown[], field: string): readonly number[] {
  if (field !== '') spend(list.length);
  return list.flatMap(item => numberOf(field === '' ? item : fieldOf(item, field)) ?? []);
}

/** The day of the week a week may be said to start on, from 0 for Sunday. */
const WEEKDAYS: Readonly<Record<string, number>> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

/** The first month of a quarter or a year as a grid of periods writes it, such as 2026-Q3 or 2026, or nothing. */
function periodMonth(value: unknown): string {
  const found = typeof value === 'string' ? /^(\d{4})(?:-Q([1-4]))?$/.exec(value) : null;
  return found === null ? '' : `${found[1]}-${two(Number(found[2] ?? 1) * 3 - 2)}`;
}

/** The days of the week or month that holds a day or a month (0178), a run of days, or the months, quarters or years (0211). */
function daysOf(value: unknown, args: Readonly<Record<string, unknown>>, language: string): readonly { key: string; date: string; outside: boolean }[] {
  const month = readMonth(value);
  const written = typeof value === 'string' && /^\d{4}$/.test(value) ? `${value}-01-01` : value;
  const day = month === '' ? (momentOf(written)?.day ?? '') : `${month}-01`;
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
  if (args['of'] === 'days') return run(day, Math.min(MOST_SPAN, Math.max(0, Math.trunc(asNumber(args['count'])) || 0)), '');
  const year = Number(day.slice(0, 4));
  const starts = (of: number, at: number, outside = false): { key: string; date: string; outside: boolean } => {
    const date = `${String(of).padStart(4, '0')}-${two(at)}-01`;
    return { key: date, date, outside };
  };
  if (args['of'] === 'months') return Array.from({ length: 12 }, (_, index) => starts(year, index + 1));
  if (args['of'] === 'quarters') return Array.from({ length: 4 }, (_, index) => starts(year, index * 3 + 1));
  if (args['of'] === 'decade') {
    const first = year - (year % 10);
    // With whole, the year before and the year after too, so twelve fill a grid.
    const whole = args['whole'] === true;
    return Array.from({ length: whole ? 12 : 10 }, (_, index) => first + index - (whole ? 1 : 0))
      .filter(one => one > 0 && one <= 9999)
      .map(one => starts(one, 1, one < first || one > first + 9));
  }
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

/** The most pages `siblings` or `boundaries` may ask for beside a page or at an end. */
const MOST_BESIDE = 10;

/** As `pageRuns`, with so many pages beside the one shown and so many at each end (0211). The row keeps its width as the person moves. */
function pageRunsBy(current: number, count: number, siblings: number, ends: number): ReturnType<typeof pageRuns> {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  const from = Math.max(Math.min(current - siblings, count - ends - siblings * 2 - 1), ends + 2);
  const to = Math.min(Math.max(current + siblings, ends + siblings * 2 + 2), count - ends - 1);
  const gapStart = from > ends + 2;
  const gapEnd = to < count - ends - 1;
  // Where only one page would be left out, the page itself is drawn and not a gap.
  const middle = new Set([...(gapStart ? [] : [ends + 1]), ...range(from, to), ...(gapEnd ? [] : [count - ends])]);
  return {
    first: range(1, Math.min(ends, count)),
    middle: [...middle].filter(page => page > ends && page <= count - ends).sort((one, other) => one - other),
    last: range(Math.max(count - ends + 1, ends + 1), count),
    gapStart,
    gapEnd,
  };
}

/** A count of pages a setting asks for, from 0 to `MOST_BESIDE`, or 1 when it is left out. */
const beside = (value: unknown): number => (value === undefined || value === null ? 1 : Math.min(MOST_BESIDE, Math.max(0, Math.trunc(asNumber(value)) || 0)));

/** A time of day as the standard form writes it, with or without seconds. */
const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/** A day and a time of day: the time is empty for a day alone. */
interface Moment {
  readonly day: string;
  readonly time: string;
}

const two = (value: number): string => String(value).padStart(2, '0');

/** The day and time a clock on the reader's wall shows. */
const onTheWall = (at: Date): Moment => ({ day: `${String(at.getFullYear()).padStart(4, '0')}-${two(at.getMonth() + 1)}-${two(at.getDate())}`, time: `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}` });

/**
 * A day, or a moment such as `2026-12-07T09:30`, as the day and time the reader sees. A moment with a time zone is turned
 * into the reader's own, as the date formatters show it. One with none is taken as written. Anything else is nothing.
 */
function momentOf(value: unknown): Moment | undefined {
  if (typeof value !== 'string') return undefined;
  if (readDay(value) !== '') return { day: value, time: '' };
  const found = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(value);
  if (found === null) return undefined;
  const [, day = '', time = '', zone] = found;
  if (readDay(day) === '' || !CLOCK.test(time)) return undefined;
  if (zone === undefined) return { day, time };
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? undefined : onTheWall(at);
}

/** A time of day with its seconds, so two can be compared as words. */
const fullClock = (time: string): string => (time.length === 5 ? `${time}:00` : time);

/** Whether one is before, the same as, or after another, as `is` asks. */
function stands(one: string, other: string, is: unknown): boolean {
  switch (is) {
    case 'before':
      return one < other;
    case 'on-or-before':
      return one <= other;
    case 'same':
      return one === other;
    case 'on-or-after':
      return one >= other;
    case 'after':
      return one > other;
    default:
      return false;
  }
}

/** The seconds of a moment on the reader's wall. */
function secondsOf({ day, time }: Moment): number {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const [hour = 0, minute = 0, second = 0] = time === '' ? [] : time.split(':').map(Number);
  const at = new Date(2000, 0, 1, hour, minute, second);
  at.setFullYear(year, month - 1, date);
  return Math.round(at.getTime() / 1000);
}

const SECONDS_IN: Readonly<Record<string, number>> = { seconds: 1, minutes: 60, hours: 3600 };

/** The most items a helper that makes a run of things gives. */
const MOST_MADE = 1000;
/** The most days one event of `by-day` runs for, and the most days and repeats looked at for one event. */
const MOST_SPAN = 400;
const MOST_LOOKED = 1000;

/** The longest name `computed` gives a new field. */
const MOST_NAME = 64;

/** The items of a list each once for every day it is on, in the order of the days (0211). */
function byDay(value: unknown, args: Readonly<Record<string, unknown>>): readonly Record<string, unknown>[] {
  const from = nameOf(args['from'] ?? '');
  const to = nameOf(args['to'] ?? '');
  const every = nameOf(args['every'] ?? '');
  const until = nameOf(args['until'] ?? '');
  const first = readDay(args['first']);
  const last = readDay(args['last']);
  const out: Record<string, unknown>[] = [];
  const items = listOf(value);
  for (let index = 0; index < items.length && out.length < MOST_MADE; index += 1) {
    const item = items[index];
    const start = momentOf(fieldOf(item, from))?.day;
    if (start === undefined) continue;
    const end = momentOf(fieldOf(item, to))?.day ?? start;
    const span = end > start ? Math.min(MOST_SPAN, daysBetween(start, end)) : 0;
    const unit = nameOf(fieldOf(item, every) ?? '');
    const repeats = unit === 'day' || unit === 'week' || unit === 'month' || unit === 'year';
    // A repeat stops at its own last day, or else at the last day asked for. With neither it is listed once.
    const own = momentOf(fieldOf(item, until))?.day ?? '';
    const stop = own !== '' && (last === '' || own < last) ? own : last;
    const key = keyOf(item) ?? String(index + 1);
    const fields = typeof item === 'object' && item !== null ? fieldsOf(item).length : 0;
    // Straight to the first repeat that can reach the days shown: a month is at most 31 days and a year 366.
    const apart = unit === 'week' ? 7 : unit === 'month' ? 31 : unit === 'year' ? 366 : 1;
    let turn = repeats && stop !== '' && first > start ? Math.max(0, Math.floor((daysBetween(start, first) - span) / apart)) : 0;
    // What this one event may still look at.
    let allowed = MOST_LOOKED;
    for (; allowed > 0 && out.length < MOST_MADE; turn += 1) {
      allowed -= 1;
      spend(4);
      const begins = !repeats || turn === 0 ? start : unit === 'month' ? addMonths(start, turn) : unit === 'year' ? addMonths(start, 12 * turn) : addDays(start, turn * apart);
      if (turn > 0 && (begins > stop || readDay(begins) === '')) break;
      for (let after = first > begins ? daysBetween(begins, first) : 0; after <= span && allowed > 0 && out.length < MOST_MADE; after += 1) {
        allowed -= 1;
        spend(1);
        const day = addDays(begins, after);
        if (last !== '' && day > last) break;
        spend(8 + fields);
        out.push({ ...(item as Record<string, unknown>), key: `${key}@${day}`, of: key, day });
      }
      if (!repeats || stop === '') break;
    }
  }
  const dayOf = (one: Readonly<Record<string, unknown>>): string => String(one['day']);
  return out.sort((one, other) => (dayOf(one) < dayOf(other) ? -1 : dayOf(one) > dayOf(other) ? 1 : 0));
}

/** A group as it is, or nothing. */
const groupOf = (value: unknown): Readonly<Record<string, unknown>> | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined);

/** Cells shared out among the items of a list by their amounts, the largest remainders getting the cells left over. */
function shareCells(value: unknown, args: Readonly<Record<string, unknown>>): readonly { key: string; item: string; place: number }[] {
  const of = nameOf(args['of'] ?? '');
  const count = args['count'] === undefined ? 100 : Math.min(MOST_MADE, Math.max(0, Math.trunc(asNumber(args['count'])) || 0));
  const items = listOf(value);
  const amounts = items.map(item => Math.max(0, numberOf(of === '' ? item : fieldOf(item, of)) ?? 0));
  const total = amounts.reduce((sum, one) => sum + one, 0);
  if (total <= 0 || !Number.isFinite(total)) return [];
  const shares = amounts.map(amount => (amount / total) * count);
  const cells = shares.map(Math.floor);
  const left = count - cells.reduce((sum, one) => sum + one, 0);
  const order = shares.map((share, index) => ({ index, over: share - Math.floor(share) })).sort((one, other) => other.over - one.over || one.index - other.index);
  for (const { index } of order.slice(0, Math.max(0, left))) cells[index] = (cells[index] ?? 0) + 1;
  spend(4 * count);
  const out: { key: string; item: string; place: number }[] = [];
  cells.forEach((many, index) => {
    for (let at = 0; at < many; at += 1) out.push({ key: String(out.length + 1), item: keyOf(items[index]) ?? String(index + 1), place: index + 1 });
  });
  return out;
}

/** The scripts written from right to left. */
const RIGHT_TO_LEFT: ReadonlySet<string> = new Set(['Adlm', 'Arab', 'Hebr', 'Nkoo', 'Rohg', 'Syrc', 'Thaa']);

/**
 * The web's code for every helper the product ships. A site's own helper has none: it is steps, each one of these (0084).
 *
 * The definition holds each helper's name, shapes and worked cases (`helpers.json`).
 * `satisfies` makes a helper with no code here a type error, and the test runs every worked case against this code.
 */
/** The most fields `grouped-levels` and `column-groups` group by, and the most it adds up, so their work stays bounded. */
const MOST_LEVELS = 4;
const MOST_TOTALS = 12;

/** A group's name in a key is this long at most, so a key does not grow with what the items say. */
const MOST_IN_KEY = 64;

/** The names a row of `grouped-levels` says of itself, which no total may take. */
const ROW_NAMES: ReadonlySet<string> = new Set(['key', 'level', 'label', 'count', 'open']);

/** A field name, or a list of them, as names: at most so many. */
const fieldNames = (value: unknown, most: number): readonly string[] => namesOf(value).slice(0, most).map(nameOf).filter(name => name !== '');

/** A field of an item as a group's name. What has none is named by empty words. */
function groupName(item: unknown, field: string): string {
  const held = fieldOf(item, field);
  const name = missing(held) ? '' : nameOf(held);
  spend(1 + (name.length >> 6));
  return name;
}

/**
 * Items grouped by several fields, as one flat list in the order a tree is drawn (0218): a row for each group, one level for
 * each field, and under the last its items, a level deeper. Every row says its `level`, so the list is also a table's `levels`.
 */
function groupedLevels(value: unknown, args: Readonly<Record<string, unknown>>): readonly object[] {
  const list = listOf(value);
  const by = fieldNames(args['by'], MOST_LEVELS);
  // Each group row says each total's name again, so a long one is left out, as a long name is for a new field.
  const totals = fieldNames(args['total'], MOST_TOTALS).filter(name => name.length <= MOST_IN_KEY && !ROW_NAMES.has(name));
  const leaf = nameOf(args['leaf'] ?? '');
  const leaves = args['leaves'] !== false;
  const open = args['open'] === undefined ? by.length : Math.max(0, Math.trunc(asNumber(args['open'])) || 0);
  interface Group {
    readonly items: unknown[];
    readonly under: Map<string, Group>;
  }
  const root: Group = { items: [], under: new Map() };
  for (const item of list) {
    let group = root;
    for (const field of by) {
      const name = groupName(item, field);
      let next = group.under.get(name);
      if (next === undefined) group.under.set(name, (next = { items: [], under: new Map() }));
      group = next;
      group.items.push(item);
    }
    if (by.length === 0) group.items.push(item);
  }
  spend(list.length * totals.length);
  const rows: object[] = [];
  const taken = new Set<string>();
  /** A key not used before: two long names may be cut to the same one. */
  // Each name remembers where its numbers got to, so the same name many times does not try them all again.
  const reached = new Map<string, number>();
  const fresh = (wanted: string): string => {
    let key = wanted;
    let next = reached.get(wanted) ?? 2;
    for (; taken.has(key); next += 1) {
      spend(1);
      key = `${wanted} ${next}`;
    }
    reached.set(wanted, next);
    taken.add(key);
    return key;
  };
  const places = new Map<unknown, number>();
  if (leaves) list.forEach((item, index) => places.set(item, index + 1));
  const leafRow = (item: unknown, level: number): void => {
    const fields = typeof item === 'object' && item !== null && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
    spend(4);
    const key = keyOf(item) ?? `row-${places.get(item)}`;
    rows.push({ ...fields, key, level, ...(leaf === '' ? {} : { label: words(fieldOf(item, leaf)) }) });
  };
  const walk = (group: Group, level: number, path: string): void => {
    if (level > by.length) {
      if (leaves) for (const item of group.items) leafRow(item, level);
      return;
    }
    // What has no name comes last, as `grouped` puts it.
    const unnamed = group.under.get('');
    const named = [...group.under].filter(([name]) => name !== '');
    for (const [name, under] of unnamed === undefined ? named : [...named, ['', unnamed] as const]) {
      const key = fresh(`${path}/${name.slice(0, MOST_IN_KEY)}`);
      // Each total walks the group once, so the work is the items times the levels times the totals.
      spend(under.items.length * totals.length);
      const row: Record<string, unknown> = { key, level, label: name, count: under.items.length };
      for (const total of totals) Object.defineProperty(row, total, { value: sumOf(under.items, total), enumerable: true, writable: true, configurable: true });
      // Closed below the levels that start open, where there is something under it.
      if (level > open && (level < by.length || leaves)) row['open'] = false;
      rows.push(row);
      walk(under, level + 1, key);
    }
  };
  if (by.length === 0) {
    if (leaves) for (const item of list) leafRow(item, 1);
    return rows;
  }
  walk(root, 1, '');
  return rows;
}

/**
 * The groups over a table's columns, from two or more fields of each column (0218): a run is columns side by side that share
 * that field and every field before it. `part: keys` gives each column's names, for the table's `groupkeys`.
 */
function columnGroups(value: unknown, args: Readonly<Record<string, unknown>>): readonly unknown[] {
  const columns = listOf(value);
  const by = fieldNames(args['by'], MOST_LEVELS);
  spend(columns.length * by.length);
  const names = columns.map(column => by.map(field => groupName(column, field)));
  if (args['part'] === 'keys') return names;
  const runs: { key: string; level: number; label: string; span: number }[] = [];
  by.forEach((_, depth) => {
    let run: (typeof runs)[number] | undefined;
    let before: readonly string[] = [];
    names.forEach((column, at) => {
      spend(depth + 1);
      const name = column[depth] as string;
      if (name === '') run = undefined;
      else if (run !== undefined && column.slice(0, depth + 1).every((one, index) => one === before[index])) run.span += 1;
      else runs.push((run = { key: `${depth + 1}-${at + 1}`, level: depth + 1, label: name, span: 1 }));
      before = column;
    });
  });
  return runs;
}

/** The most row fields, column fields and value fields `pivot` takes, and the most columns it makes (0252). */
const MOST_PIVOT_ROWS = 6;
const MOST_PIVOT_ACROSS = 2;
const MOST_PIVOT_VALUES = 4;
const MOST_PIVOT_COLUMNS = 200;

/** How `pivot` may put the numbers of a group together, by name. */
const SUMS: ReadonlySet<string> = new Set(['sum', 'count', 'average', 'least', 'most']);

interface Measure {
  readonly field: string;
  readonly is: string;
  readonly label: string;
}

/** The value fields of a pivot: each a field's name, or `{ field, is, label }`. What names no field is left out. */
function measuresOf(value: unknown, is: unknown): readonly Measure[] {
  return namesOf(value)
    .slice(0, MOST_PIVOT_VALUES)
    .flatMap(one => {
      const group = groupOf(one);
      const field = nameOf(group === undefined ? one : (fieldOf(group, 'field') ?? ''));
      const asked = nameOf(fieldOf(group, 'is') ?? is ?? '');
      return field === '' ? [] : [{ field, is: SUMS.has(asked) ? asked : 'sum', label: nameOf(fieldOf(group, 'label') ?? field) }];
    });
}

/** The records of a group put together, or nothing when there is none to say. */
function measured(items: readonly unknown[], { field, is }: Measure): number | null {
  if (items.length === 0) return null;
  spend(items.length);
  let count = 0;
  let sum = 0;
  let least = Number.POSITIVE_INFINITY;
  let most = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    const held = fieldOf(item, field);
    if (is === 'count') {
      if (!missing(held)) count += 1;
      continue;
    }
    const number = numberOf(held);
    if (number === undefined) continue;
    count += 1;
    sum += number;
    least = Math.min(least, number);
    most = Math.max(most, number);
  }
  if (is === 'count') return count;
  if (count === 0) return null;
  return is === 'sum' ? sum : is === 'average' ? sum / count : is === 'least' ? least : most;
}

/** A group of records by the values of some fields, with the groups under it in the order they are first met. */
interface Split {
  readonly items: unknown[];
  readonly under: Map<string, Split>;
}

/** Records split by one field after another. */
function splitBy(list: readonly unknown[], by: readonly string[]): Split {
  const root: Split = { items: [...list], under: new Map() };
  for (const item of list) {
    let group = root;
    for (const field of by) {
      const name = groupName(item, field);
      let next = group.under.get(name);
      if (next === undefined) group.under.set(name, (next = { items: [], under: new Map() }));
      group = next;
      group.items.push(item);
    }
  }
  return root;
}

/** The groups under one, those with no name last, as `grouped` puts them. */
function inside(group: Split): readonly (readonly [string, Split])[] {
  const unnamed = group.under.get('');
  const named = [...group.under].filter(([name]) => name !== '');
  return unnamed === undefined ? named : [...named, ['', unnamed]];
}

/**
 * Records made into a pivot table (0252): a row for each group of the `by` fields, as a tree, and a column for each group of
 * the `across` fields and each value. `part` says which list: `rows`, each with its cells; `columns`; `keys`, the names over
 * each column for a table's `groupkeys`, the first for the rows' own column; `groups`, the runs of those names for its
 * `groups` slot; and `totals`, one cell for each column over every record.
 */
function pivot(value: unknown, args: Readonly<Record<string, unknown>>): readonly unknown[] {
  const list = listOf(value);
  const by = fieldNames(args['by'], MOST_PIVOT_ROWS);
  const across = fieldNames(args['across'], MOST_PIVOT_ACROSS);
  const measures = measuresOf(args['values'], args['is']);
  const part = nameOf(args['part'] ?? 'rows');
  if (measures.length === 0) return [];
  spend(list.length * (by.length + across.length + 1));

  /** Which column group each record is in, by the values of the `across` fields. */
  const tupleOf = (item: unknown): string => JSON.stringify(across.map(field => groupName(item, field)));
  const tuples: (readonly string[])[] = [];
  const walk = (group: Split, names: readonly string[]): void => {
    if (names.length === across.length) {
      if (tuples.length * measures.length < MOST_PIVOT_COLUMNS) tuples.push(names);
      return;
    }
    for (const [name, under] of inside(group)) walk(under, [...names, name]);
  };
  if (across.length > 0) walk(splitBy(list, across), []);
  else tuples.push([]);
  const columns = tuples.flatMap(names => measures.map(measure => ({ tuple: JSON.stringify(names), group: names, measure, total: false })));
  if (args['total'] === true && across.length > 0) for (const measure of measures) columns.push({ tuple: '', group: [], measure, total: true });
  const keyFor = (at: number): string => `c${at + 1}`;

  if (part === 'columns') return columns.map(({ group, measure, total }, at) => ({ key: keyFor(at), group, label: measure.label, field: measure.field, is: measure.is, total }));
  if (part === 'keys') return [[], ...columns.map(column => column.group)];
  if (part === 'groups') {
    const fields = across.map((_, at) => `g${at}`);
    const named = [[], ...columns.map(column => column.group)].map(group => Object.fromEntries(fields.map((field, at) => [field, group[at] ?? ''])));
    return columnGroups(named, { by: fields });
  }

  /** The cells of some records, one for each column. */
  const cells = (items: readonly unknown[]): readonly { key: string; value: number | null }[] => {
    const bucket = new Map<string, unknown[]>();
    spend(items.length + columns.length);
    for (const item of items) {
      const tuple = tupleOf(item);
      const held = bucket.get(tuple);
      if (held === undefined) bucket.set(tuple, [item]);
      else held.push(item);
    }
    return columns.map((column, at) => ({ key: keyFor(at), value: measured(column.total ? items : (bucket.get(column.tuple) ?? []), column.measure) }));
  };
  if (part === 'totals') return cells(list);

  const open = args['open'] === undefined ? by.length : Math.max(0, Math.trunc(asNumber(args['open'])) || 0);
  const rows: object[] = [];
  const taken = new Set<string>();
  const tree = (group: Split, level: number, path: string): void => {
    for (const [name, under] of inside(group)) {
      // Two long names may be cut to the same key, so a number tells them apart.
      let key = `${path}/${name.slice(0, MOST_IN_KEY)}`;
      for (let next = 2; taken.has(key); next += 1) {
        spend(1);
        key = `${path}/${name.slice(0, MOST_IN_KEY)} ${next}`;
      }
      taken.add(key);
      const branch = level < by.length;
      rows.push({ key, level, label: name, count: under.items.length, branch, ...(branch && level > open ? { open: false } : {}), cells: cells(under.items) });
      if (branch) tree(under, level + 1, key);
    }
  };
  if (by.length > 0) tree(splitBy(list, by), 1, '');
  return rows;
}

/**
 * A list drawn as a tree, put in order among those under the same one, each keeping the items under it (0253). `depth` is the
 * field that says how deep an item is, from 1.
 */
function sortedTree<Item>(items: readonly Item[], depth: string, compare: (one: Item, other: Item) => number): Item[] {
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

/** The key of the first of the last `count` items, such as the first message not yet read. Empty when there is none. */
function firstUnread(value: unknown, args: Readonly<Record<string, unknown>>): string {
  const list = listOf(value);
  const count = Math.trunc(asNumber(args['count'])) || 0;
  if (count < 1 || list.length === 0) return '';
  return keyOf(list[Math.max(0, list.length - count)]) ?? '';
}

export const HELPERS = {
  pivot,
  'grouped-levels': groupedLevels,
  'column-groups': columnGroups,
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
    // A setting a composition leaves out may arrive as nothing at all, so both count as not given.
    const sized = (args['siblings'] ?? null) !== null || (args['boundaries'] ?? null) !== null;
    const runs = sized && count > 0 ? pageRunsBy(current, count, beside(args['siblings']), beside(args['boundaries'])) : pageRuns(current, count, asNumber(args['run']) === 4 ? 4 : 5);
    switch (args['part']) {
      // Every page, for a row that leaves none out (0275). A row of thousands of links is no use to anyone, so it is capped.
      case 'all':
        return Array.from({ length: Math.min(count, MOST_ALL) }, (_, at) => link(at + 1));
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
    const level = nameOf(args['level'] ?? '');
    const sorting = (one: unknown, other: unknown): number => turn * compare(cell(one), cell(other));
    const ordered =
      at < 0 || turn === 0
        ? rows
        : level !== ''
          ? sortedTree(rows, level, sorting)
          : rows.map((row, index) => ({ row, index })).sort((a, b) => sorting(a.row, b.row) || a.index - b.index).map(one => one.row);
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
    const part = args['part'];
    const groups = new Map<string, unknown[]>();
    for (const item of listOf(value)) {
      const kept = fieldOf(item, by);
      // By the day or the month of a moment, such as the day a message was sent.
      const day = part === 'day' || part === 'month' ? (momentOf(kept)?.day ?? '') : '';
      const held = part === 'day' ? day : part === 'month' ? day.slice(0, 7) : kept;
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
  'date-add': (value, args) => {
    const day = readDay(value);
    const by = Math.trunc(asNumber(args['by']));
    // A step past some thousands of years is no day.
    if (day === '' || !Number.isFinite(by) || Math.abs(by) > MOST_DATE_STEPS) return '';
    const unit = args['unit'];
    return readDay(unit === 'month' ? addMonths(day, by) : unit === 'year' ? addMonths(day, 12 * by) : addDays(day, unit === 'week' ? 7 * by : by));
  },
  'date-test': (value, args) => {
    const than = args['than'];
    // Two times of day.
    if (typeof value === 'string' && typeof than === 'string' && CLOCK.test(value) && CLOCK.test(than)) return stands(fullClock(value), fullClock(than), args['is']);
    const one = momentOf(value);
    const other = momentOf(than);
    if (one === undefined || other === undefined) return false;
    // With a time on only one of them, the days are compared.
    const timed = one.time !== '' && other.time !== '';
    return stands(timed ? `${one.day} ${fullClock(one.time)}` : one.day, timed ? `${other.day} ${fullClock(other.time)}` : other.day, args['is']);
  },
  'date-part': (value, args) => {
    // A period as a grid of periods writes it: a quarter, such as 2026-Q3, is its first month, and a year is its January.
    const period = periodMonth(value);
    const month = period === '' ? readMonth(value) : period;
    const moment = momentOf(value);
    const day = moment?.day ?? '';
    const held = month === '' ? monthOf(day) : month;
    const time = moment?.time ?? (typeof value === 'string' && CLOCK.test(value) ? value : '');
    switch (args['part']) {
      case 'year':
        return held.slice(0, 4);
      case 'month':
        return held;
      case 'month-of-year':
        return held.slice(5);
      case 'quarter':
        return held === '' ? '' : String(Math.ceil(Number(held.slice(5)) / 3));
      case 'day':
        return day === '' ? '' : String(Number(day.slice(8)));
      case 'weekday':
        return day === '' ? '' : String(((weekdayOf(day) + 6) % 7) + 1);
      case 'week':
        return day === '' ? '' : String(isoWeek(day));
      case 'date':
        return day;
      case 'time':
        return time;
      case 'hour':
        return time === '' ? '' : String(Number(time.slice(0, 2)));
      case 'minute':
        return time === '' ? '' : String(Number(time.slice(3, 5)));
      case 'second':
        return time === '' ? '' : String(Number(time.slice(6, 8)));
      default:
        return '';
    }
  },
  'date-days': daysOf,
  // Whether an hour or a time of day is outside the first and the last allowed, for a column of hours or minutes (0250).
  'time-out': (value, args) => {
    // A column's hour or minute is a number, or a key such as "09".
    const digits = (one: unknown): number | undefined => (typeof one === 'string' && /^\d{1,2}$/.test(one) ? Number(one) : numberOf(one));
    const clock = typeof value === 'string' && CLOCK.test(value) ? fullClock(value).slice(0, 5) : '';
    // With `hour`, the value is a minute of that hour. With a time, both are in it. Else the value is an hour.
    const of = clock !== '' ? Number(clock.slice(0, 2)) : digits(Object.hasOwn(args, 'hour') ? args['hour'] : value);
    const minute = clock !== '' ? Number(clock.slice(3, 5)) : Object.hasOwn(args, 'hour') ? digits(value) : undefined;
    if (of === undefined || !Number.isInteger(of)) return false;
    const period = args['period'];
    const hour = period === 'am' || period === 'pm' ? (of % 12) + (period === 'pm' ? 12 : 0) : of;
    if (hour < 0 || hour > 23) return false;
    // With no minute the whole hour is asked of: it is out only when no minute of it is allowed.
    const from = hour * 60 + (minute ?? 0);
    const to = hour * 60 + (minute ?? 59);
    const limit = (one: unknown): number | null => (typeof one === 'string' && CLOCK.test(one) ? Number(one.slice(0, 2)) * 60 + Number(one.slice(3, 5)) : null);
    const [min, max] = [limit(args['min']), limit(args['max'])];
    return (min !== null && to < min) || (max !== null && from > max);
  },
  // The operations of 0211.
  now: (_value, args) => {
    const at = momentOf(args['at']) ?? onTheWall(new Date());
    if (args['part'] === 'time') return at.time.slice(0, 5);
    if (args['part'] === 'moment') return at.time === '' ? at.day : `${at.day}T${at.time.slice(0, 5)}`;
    return at.day;
  },
  'date-at': (value, args) => {
    const day = momentOf(value)?.day ?? '';
    const time = args['time'];
    if (day === '') return '';
    return typeof time === 'string' && CLOCK.test(time) ? `${day}T${time}` : day;
  },
  'date-gap': (value, args) => {
    const from = momentOf(value);
    const to = momentOf(args['to']);
    if (from === undefined || to === undefined) return 0;
    if (args['unit'] === 'days') return daysBetween(from.day, to.day);
    const size = SECONDS_IN[nameOf(args['unit'] ?? 'seconds')] ?? 1;
    return Math.trunc((secondsOf(to) - secondsOf(from)) / size);
  },
  'number-run': (value, args) => {
    const from = Math.trunc(asNumber(value));
    const to = Math.trunc(asNumber(args['to']));
    const step = Math.abs(Math.trunc(asNumber(args['step']))) || 1;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) return [];
    const count = Math.min(MOST_MADE, Math.floor(Math.abs(to - from) / step) + 1);
    spend(4 * count);
    const turn = to < from ? -step : step;
    return Array.from({ length: count }, (_, index) => ({ key: String(from + index * turn), number: from + index * turn }));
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
  'by-day': byDay,
  computed: (value, args) => {
    const first = nameOf(args['first'] ?? '');
    const second = nameOf(args['second'] ?? '');
    const asked = nameOf(args['as'] ?? '');
    const as = asked !== '' && asked.length <= MOST_NAME ? asked : 'result';
    const is = args['is'];
    const list = listOf(value);
    spend(4 * list.length);
    return list.map(item => {
      const one = numberOf(fieldOf(item, first));
      const other = numberOf(fieldOf(item, second));
      const group = groupOf(item);
      if (group === undefined || one === undefined || other === undefined) return item;
      const made = is === 'plus' ? one + other : is === 'minus' ? one - other : is === 'times' ? one * other : is === 'divided' ? (other === 0 ? 0 : one / other) : undefined;
      if (made === undefined) return item;
      spend(1 + fieldsOf(group).length);
      return { ...group, [as]: made };
    });
  },
  'share-cells': shareCells,
  numbered: (value, args) => {
    const list = listOf(value);
    const next = nameOf(args['next'] ?? '');
    // Turned round first, so the place, the sides and the item after are those of the order that is drawn.
    const drawn = args['reverse'] === true ? [...list].reverse() : list;
    return drawn.map((item, index) => {
      const group = groupOf(item);
      if (group === undefined) return item;
      spend(4 + fieldsOf(group).length);
      const following = next === '' ? undefined : fieldOf(drawn[index + 1], next);
      return { ...group, place: index + 1, odd: index % 2 === 0, last: index === drawn.length - 1, ...(following === undefined ? {} : { next: following }) };
    });
  },
  'text-direction': (value, _args, language) => {
    const tag = typeof value === 'string' && value !== '' ? value : language;
    try {
      return RIGHT_TO_LEFT.has(new Intl.Locale(tag).maximize().script ?? '') ? 'rtl' : 'ltr';
    } catch {
      return 'ltr';
    }
  },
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
