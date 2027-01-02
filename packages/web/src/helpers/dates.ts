/** The helpers that read and make days and times (0284). */
import { closedReason } from '@inregister/definition/constraints';
import { addDays, addMonths, daysBetween, firstWeekday, isoWeek, monthOf, readDay, readMonth, readUnavailable, weekdayOf } from '../blocks/dates.ts';
import { spend } from '../work.ts';
import { CLOCK, momentOf, onTheWall, two, type Moment } from './moment.ts';
import { MOST_MADE, asNumber, fieldOf, fieldsOf, keyOf, listOf, nameOf, numberOf, type HelperCode } from './parts.ts';

/** The furthest `date-add` moves a day, in its own units. */
const MOST_DATE_STEPS = 100_000;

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

/** The most days one event of `by-day` runs for, and the most days and repeats looked at for one event. */
const MOST_SPAN = 400;

const MOST_LOOKED = 1000;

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


/** Each by its name. */
export const HELPERS = {
  // Why a day, or the days from `from` to it, cannot be picked (0086). A half typed or missing day is not refused here. The
  // `open-day` rule judges it (0157), so a day refused as it is typed is one the constraint refuses, and for the same reason.
  'day-refusal': (value, args) => {
    // Each is read as a day, twice.
    spend(40 * listOf(args['in']).length);
    return closedReason({ days: readUnavailable(args['in']), from: 'from' }, value, { from: args['from'] }) ?? '';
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
  'by-day': byDay,
} as const satisfies Readonly<Record<string, HelperCode>>;
