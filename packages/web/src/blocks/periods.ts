/**
 * Months, quarters, years and decades, for the grid that picks one (0202). A period is held as its first day, such as
 * `2026-04-01` for April to June 2026, so every sum and every comparison of days holds for periods too. Only what a page reads
 * and writes is its own text: `2026-04`, `2026-Q2`, `2026`, or the first year of a decade, `2020`.
 */

import { addDays, addMonths, readDay, type Unavailable } from './dates.ts';

export type Unit = 'day' | 'month' | 'quarter' | 'year' | 'decade';

/** A level that is not days: what a page of it holds, how many in a row, and how many months one of its cells is. */
export type Period = Exclude<Unit, 'day'>;

export const PERIODS: Readonly<Record<Period, { readonly months: number; readonly size: number; readonly columns: number }>> = {
  month: { months: 1, size: 12, columns: 3 },
  quarter: { months: 3, size: 4, columns: 4 },
  year: { months: 12, size: 10, columns: 5 },
  decade: { months: 120, size: 10, columns: 2 },
};

/** The levels a person passes through from what is picked to the widest, narrowest first. */
export function levels(unit: Unit): readonly Unit[] {
  if (unit === 'day') return ['day', 'month', 'year', 'decade'];
  if (unit === 'month' || unit === 'quarter') return [unit, 'year', 'decade'];
  return unit === 'year' ? ['year', 'decade'] : ['decade'];
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** The month of a day, counted from the first month of year 0. */
const monthIndex = (day: string): number => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;

const fromIndex = (index: number): string => `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}-01`;

/** The first day of the period that holds a day. */
export function startOf(day: string, unit: Unit): string {
  if (unit === 'day' || day === '') return day;
  const { months } = PERIODS[unit];
  return fromIndex(Math.floor(monthIndex(day) / months) * months);
}

/** The last day of the period that starts on `start`. */
export const endOf = (start: string, unit: Period): string => addDays(addMonths(start, PERIODS[unit].months), -1);

/** The first cell of the page that holds a day: January for months and quarters, the first year of a decade, of a century. */
export function pageOf(day: string, unit: Period): string {
  const span = PERIODS[unit].months * PERIODS[unit].size;
  return fromIndex(Math.floor(monthIndex(day) / span) * span);
}

/** A period as a page writes it: `2026-04`, `2026-Q2`, `2026`, or `2020` for a decade. */
export function codeOf(start: string, unit: Unit): string {
  if (unit === 'day' || start === '') return start;
  if (unit === 'month') return start.slice(0, 7);
  if (unit === 'quarter') return `${start.slice(0, 4)}-Q${Math.floor((Number(start.slice(5, 7)) - 1) / 3) + 1}`;
  return start.slice(0, 4);
}

/** The first day of the period a page wrote, or of the one that holds a day or a month it wrote, else nothing. */
export function readPeriod(value: unknown, unit: Unit): string {
  if (unit === 'day') return readDay(value);
  if (typeof value !== 'string') return '';
  const quarter = /^(\d{4})-Q([1-4])$/.exec(value);
  const written = quarter !== null ? `${quarter[1]}-${pad(Number(quarter[2]) * 3 - 2)}-01` : /^\d{4}$/.test(value) ? `${value}-01-01` : /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : value;
  return startOf(readDay(written), unit);
}

/**
 * The closed periods, from the closed days: a period is closed only where one run of days covers all of it. A period with some
 * open days can still be picked.
 */
export function closedPeriods(days: readonly Unavailable[], unit: Period): readonly Unavailable[] {
  return days.flatMap(({ date, to, reason }): Unavailable[] => {
    const until = to ?? date;
    const first = startOf(date, unit) === date ? date : addMonths(startOf(date, unit), PERIODS[unit].months);
    const last = startOf(until, unit);
    const end = endOf(last, unit) <= until ? last : addMonths(last, -PERIODS[unit].months);
    return first > end ? [] : [{ date: first, ...(end > first ? { to: end } : {}), reason }];
  });
}
