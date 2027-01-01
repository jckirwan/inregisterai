/**
 * The parts of a date or a time typed one at a time (0179): their order and marks for a language, and the value they make,
 * written as the browser's own date and time fields write theirs. Nothing here touches the page.
 */
import { addDays, addMonths, readDay } from './dates.ts';

export type Part = 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'period';
export type Holds = 'date' | 'time' | 'date-time';

/** What has been filled in of one end. In a 12 hour clock `hour` is 1 to 12 and `period` is 0 before noon and 1 after. */
export type Filled = Partial<Record<Part, number>>;

export interface Shape {
  readonly holds: Holds;
  readonly seconds: boolean;
  readonly twelve: boolean;
}

/** A part to fill in, or the words or marks written between two. */
export type Piece = { readonly part: Part } | { readonly mark: string };

const ORDERS: Readonly<Record<string, readonly Part[]>> = { dmy: ['day', 'month', 'year'], mdy: ['month', 'day', 'year'], ymd: ['year', 'month', 'day'] };

function pieces(language: string, options: Intl.DateTimeFormatOptions): readonly Piece[] {
  const made = new Intl.DateTimeFormat(language, { ...options, calendar: 'gregory', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(2003, 10, 22, 15, 4, 5)));
  return made.map(({ type, value }) => (type === 'literal' ? { mark: value } : { part: (type === 'dayPeriod' ? 'period' : type) as Part }));
}

const named = new Map<string, Intl.DisplayNames>();

/** What a language calls the parts of a date, such as its word for month. Kept, since it takes a few milliseconds to make on a slow phone. */
export function partNames(language: string): Intl.DisplayNames {
  let names = named.get(language);
  if (names === undefined) named.set(language, (names = new Intl.DisplayNames(language, { type: 'dateTimeField' })));
  return names;
}

/** Whether the language and region tell the time on a 12 hour clock. */
export function twelveHours(language: string): boolean {
  const cycle = new Intl.DateTimeFormat(language, { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h12' || cycle === 'h11';
}

/**
 * The parts in the order, and with the marks between them, that the language writes. `order` is the page's own order of a
 * date, and keeps the language's first mark between its parts.
 */
export function layout(language: string, shape: Shape, order: string): readonly Piece[] {
  const date = shape.holds === 'time' ? [] : pieces(language, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const asked = Object.hasOwn(ORDERS, order) ? ORDERS[order] : undefined;
  const mark = date.find((one): one is { mark: string } => 'mark' in one)?.mark ?? '-';
  const ordered = asked === undefined ? date : date.length === 0 ? [] : asked.flatMap((part, index) => (index === 0 ? [{ part }] : [{ mark }, { part }]));
  const time = shape.holds === 'date' ? [] : pieces(language, { hour: '2-digit', minute: '2-digit', ...(shape.seconds ? { second: '2-digit' } : {}), hourCycle: shape.twelve ? 'h12' : 'h23' });
  return [...ordered, ...(ordered.length > 0 && time.length > 0 ? [{ mark: ' ' }] : []), ...time];
}

/** The least and the greatest a part may be. A day's month and year, where known, say how long the month is. */
export function range(part: Part, shape: Shape, filled: Filled): readonly [least: number, most: number] {
  switch (part) {
    case 'year':
      return [1, 9999];
    case 'month':
      return [1, 12];
    case 'day':
      return [1, filled.month === undefined ? 31 : monthLength(filled.year ?? 2000, filled.month)];
    case 'hour':
      return shape.twelve ? [1, 12] : [0, 23];
    case 'period':
      return [0, 1];
    default:
      return [0, 59];
  }
}

const two = (value: number): string => String(value).padStart(2, '0');

export const monthLength = (year: number, month: number): number => Number(addDays(addMonths(`${String(year).padStart(4, '0')}-${two(month)}-01`, 1), -1).slice(8));

/** A part as it is shown, before the language's own digits: two figures, or four for a year. */
export const figures = (part: Part, value: number): string => (part === 'year' ? String(value).padStart(4, '0') : two(value));

/** The parts a shape needs before it has a value. */
export function needed(shape: Shape): readonly Part[] {
  const date: readonly Part[] = shape.holds === 'time' ? [] : ['year', 'month', 'day'];
  const time: readonly Part[] = shape.holds === 'date' ? [] : ['hour', 'minute', ...(shape.seconds ? (['second'] as const) : []), ...(shape.twelve ? (['period'] as const) : [])];
  return [...date, ...time];
}

/** The value the parts make, such as `2026-12-07`, `09:30` or `2026-12-07T09:30`, or nothing while any is missing or is no day. */
export function valueOf(filled: Filled, shape: Shape): string {
  if (needed(shape).some(part => filled[part] === undefined)) return '';
  const { year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0, period = 0 } = filled;
  // A year still being typed, such as 2 or 202, is not one yet.
  const date = shape.holds === 'time' ? '' : year < 1000 ? undefined : readDay(`${figures('year', year)}-${two(month)}-${two(day)}`) || undefined;
  if (date === undefined) return '';
  if (shape.holds === 'date') return date;
  const clock = shape.twelve ? (hour % 12) + 12 * period : hour;
  const time = `${two(clock)}:${two(minute)}${shape.seconds ? `:${two(second)}` : ''}`;
  return shape.holds === 'time' ? time : `${date}T${time}`;
}

/** The parts of a value in the standard form. Text that is not one fills nothing. */
export function read(value: unknown, shape: Shape): Filled {
  const found = typeof value === 'string' ? /^(?:(\d{4}-\d{2}-\d{2}))?(?:[T ]?(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?Z?$/.exec(value.trim()) : null;
  if (found === null) return {};
  const [, date = '', hour, minute, second] = found;
  const filled: Filled = {};
  if (shape.holds !== 'time' && readDay(date) !== '') {
    filled.year = Number(date.slice(0, 4));
    filled.month = Number(date.slice(5, 7));
    filled.day = Number(date.slice(8));
  }
  if (shape.holds !== 'date' && hour !== undefined && Number(hour) < 24 && Number(minute) < 60) {
    const clock = Number(hour);
    filled.hour = shape.twelve ? clock % 12 || 12 : clock;
    if (shape.twelve) filled.period = clock < 12 ? 0 : 1;
    filled.minute = Number(minute);
    if (shape.seconds) filled.second = Number(second ?? 0);
  }
  return filled;
}

/**
 * The parts found in pasted words: a value in the standard form, or runs of figures taken in the order the parts are written,
 * as a person copies a date from their own language. Nothing when it is neither.
 */
export function pasted(text: string, order: readonly Part[], shape: Shape): Filled | undefined {
  const standard = read(text, shape);
  if (needed(shape).some(part => standard[part] !== undefined)) return standard;
  const runs = text.match(/\d+/g) ?? [];
  const wanted = order.filter(part => part !== 'period');
  if (runs.length === 0 || runs.length > wanted.length) return undefined;
  const filled: Filled = {};
  for (const [index, run] of runs.entries()) {
    const part = wanted[index] as Part;
    const [least, most] = range(part, { ...shape, twelve: false }, filled);
    const number = Number(run);
    if (number < least || number > most) return undefined;
    filled[part] = number;
  }
  if (shape.twelve && filled.hour !== undefined) {
    const after = filled.hour >= 12 || /p\.?\s?m/i.test(text);
    filled.hour = filled.hour % 12 || 12;
    filled.period = after ? 1 : 0;
  }
  return filled;
}
