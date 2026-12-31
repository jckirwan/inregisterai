/**
 * Calendar days, for the block that picks one and the helper that says why one is refused (0086). A day is its ISO text, such
 * as `2026-12-07`, and never a moment: there is no time and no time zone in it, so it is the same day for everyone. The sums
 * are done in UTC only because that has no clock changes. What a language decides (names, numbers, the first day of the week)
 * comes from the browser's `Intl`.
 */

/** Dates are written in the Gregorian calendar, whatever calendar a language uses by habit, since that is what is sent. */
const GREGORIAN = { calendar: 'gregory', timeZone: 'UTC' } as const;

/** A run of days that cannot be picked, and why. `to` is the last of them; with none it is one day. */
export interface Unavailable {
  readonly date: string;
  readonly to?: string;
  readonly reason: string;
}

/** The day `date` of a month, from 1. A month or a day past the end runs on, as on a calendar. */
function utc(year: number, month: number, date: number): Date {
  const made = new Date(0);
  // `Date.UTC` reads a year under 100 as 19xx, and this does not.
  made.setUTCFullYear(year, month - 1, date);
  return made;
}

const isoOf = (date: Date): string => {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
};

function numbers(day: string): readonly [year: number, month: number, date: number] {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return [year, month, date];
}

const at = (day: string): Date => utc(...numbers(day));

/** The value when it is a real day in ISO text, else nothing: 31 February is no day. */
export function readDay(value: unknown): string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && isoOf(at(value)) === value ? value : '';
}

/** The value when it is a month in ISO text, such as `2026-12`, else nothing. */
export function readMonth(value: unknown): string {
  return typeof value === 'string' && readDay(`${value}-01`) !== '' ? value : '';
}

/** The day so many days later, or earlier. */
export function addDays(day: string, by: number): string {
  const [year, month, date] = numbers(day);
  return isoOf(utc(year, month, date + by));
}

/** How many days it is from one day to another: less than 0 when the other is earlier. */
export const daysBetween = (from: string, to: string): number => Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);

/** The same date so many months later, or earlier: the last of the month where it has no such date. */
export function addMonths(day: string, by: number): string {
  const [year, month, date] = numbers(day);
  const last = utc(year, month + by + 1, 0);
  return isoOf(date < last.getUTCDate() ? utc(year, month + by, date) : last);
}

/** The month a day is in, such as `2026-12`. */
export const monthOf = (day: string): string => day.slice(0, 7);

/** The day of the week, from 0 for Sunday. */
export const weekdayOf = (day: string): number => at(day).getUTCDay();

/** Today, on the person's own calendar. */
export function today(): string {
  const now = new Date();
  return isoOf(utc(now.getFullYear(), now.getMonth() + 1, now.getDate()));
}

/** A day held between a least and a greatest, each left out as empty text. */
export function held(day: string, min: string, max: string): string {
  if (min !== '' && day < min) return min;
  return max !== '' && day > max ? max : day;
}

/** The days that cannot be picked, from a list the page gave. One with no real date or no reason is left out. */
export function readUnavailable(given: unknown): readonly Unavailable[] {
  if (!Array.isArray(given)) return [];
  return given.flatMap((one: unknown): Unavailable[] => {
    const { date, to, reason } = (typeof one === 'object' && one !== null ? one : {}) as Record<string, unknown>;
    const first = readDay(date);
    const last = readDay(to);
    return first === '' || typeof reason !== 'string' || reason.trim() === '' ? [] : [{ date: first, ...(last > first ? { to: last } : {}), reason }];
  });
}

/** The first day that cannot be picked from one day to another, both counted, with its reason, or nothing. */
export function firstRefused(from: string, to: string, list: readonly Unavailable[]): { readonly day: string; readonly reason: string } | undefined {
  let found: { day: string; reason: string } | undefined;
  for (const one of list) {
    if (one.date > to || (one.to ?? one.date) < from) continue;
    const day = one.date < from ? from : one.date;
    if (found === undefined || day < found.day) found = { day, reason: one.reason };
  }
  return found;
}

/** Each format made once: a month asks for the same one 42 times. */
const formats = new Map<string, Intl.DateTimeFormat>();
function format(language: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${language} ${JSON.stringify(options)}`;
  let made = formats.get(key);
  if (made === undefined) formats.set(key, (made = new Intl.DateTimeFormat(language, { ...options, ...GREGORIAN })));
  return made;
}

/** What was worded lately: about a year of days. Each word comes from its key alone, so one kept is never out of date. */
const WORDS = 400;
const words = new Map<string, string>();
function worded(key: string, make: () => string): string {
  let word = words.get(key);
  if (word !== undefined) return word;
  if (words.size >= WORDS) words.clear();
  words.set(key, (word = make()));
  return word;
}

/** A day in full, with its weekday, as a screen reader hears it. */
export const fullDay = (language: string, day: string): string => worded(`${language} ${day}`, () => format(language, { dateStyle: 'full' }).format(at(day)));

/** The number of a day as the language writes numbers, with none of the marks some languages put after a date. */
export const dayNumber = (language: string, day: string): string =>
  worded(`${language} ${day.slice(8)}`, () => format(language, { day: 'numeric' }).formatToParts(at(day)).find(part => part.type === 'day')?.value ?? '');

/** A month and its year. */
export const monthAndYear = (language: string, month: string): string => format(language, { month: 'long', year: 'numeric' }).format(at(`${month}-01`));

/**
 * The day a week starts on, from 0 for Sunday, for the language and its region: Sunday for `en`, Monday for `en-NZ`, `es` and
 * `fr`. A browser that cannot say gives Monday, the first day in ISO 8601.
 */
export function firstWeekday(language: string): number {
  const locale = new Intl.Locale(language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
}

/** The seven days of the week in order from `first`, short or one letter to see, and long to hear. */
export function weekdays(language: string, first = firstWeekday(language), form: 'short' | 'narrow' = 'short'): readonly { readonly short: string; readonly long: string; readonly day: number }[] {
  return Array.from({ length: 7 }, (_, index) => {
    const number = (first + index) % 7;
    // 2 January 2000 was a Sunday.
    const day = utc(2000, 1, 2 + number);
    return { short: format(language, { weekday: form }).format(day), long: format(language, { weekday: 'long' }).format(day), day: number };
  });
}

/** The days of the weekend for the language and its region, from 0 for Sunday. A browser that cannot say gives Saturday and Sunday. */
export function weekendDays(language: string): readonly number[] {
  const locale = new Intl.Locale(language) as Intl.Locale & { getWeekInfo?: () => { weekend?: number[] }; weekInfo?: { weekend?: number[] } };
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.weekend ?? [6, 7]).map(day => day % 7);
}

/** A day's week number in ISO 8601: a week starts on Monday and belongs to the year its Thursday is in. */
export function isoWeek(day: string): number {
  const thursday = addDays(day, 3 - ((weekdayOf(day) + 6) % 7));
  return Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
}
