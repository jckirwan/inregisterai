/** A day with a time of day, as the helpers read one. */
import { readDay } from '../blocks/dates.ts';

/** A time of day as the standard form writes it, with or without seconds. */
export const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/** A day and a time of day: the time is empty for a day alone. */
export interface Moment {
  readonly day: string;
  readonly time: string;
}

export const two = (value: number): string => String(value).padStart(2, '0');

/** The day and time a clock on the reader's wall shows. */
export const onTheWall = (at: Date): Moment => ({ day: `${String(at.getFullYear()).padStart(4, '0')}-${two(at.getMonth() + 1)}-${two(at.getDate())}`, time: `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}` });

/**
 * A day, or a moment such as `2026-12-07T09:30`, as the day and time the reader sees. A moment with a time zone is turned
 * into the reader's own, as the date formatters show it. One with none is taken as written. Anything else is nothing.
 */
export function momentOf(value: unknown): Moment | undefined {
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
