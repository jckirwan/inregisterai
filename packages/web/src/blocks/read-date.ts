import type { Shape } from './mask.ts';

/**
 * A day typed as words, read in the page's language (0193): its own order of numbers, its month names, or year, month and day.
 * A year is four digits, so none is guessed. The value is `2027-01-31`, and the field shows the language's own medium form,
 * or one of the forms the date formatter names that has a year in it, so what is shown can be read again (0202).
 */
const ISO = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

/** The day as `yyyy-mm-dd`, or nothing when there is no such day. */
function day(year: number, month: number, date: number): string | undefined {
  const made = new Date(Date.UTC(2000, 0, 1));
  made.setUTCFullYear(year, month - 1, date);
  if (made.getUTCMonth() !== month - 1 || made.getUTCDate() !== date) return undefined;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

const written = (locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC' });

const bare = (word: string): string => word.toLocaleLowerCase().replace(/\./g, '');

/** The day some words say, else nothing. */
export function readDate(words: string, locale: string): string | undefined {
  const numbers = words.match(/[0-9]+/g) ?? [];
  const named = words.match(/\p{L}+\.?/gu)?.map(bare) ?? [];
  const months = (['long', 'short'] as const).flatMap(month => Array.from({ length: 12 }, (_, at) => [bare(written(locale, { month, day: 'numeric' }).formatToParts(Date.UTC(2001, at, 1)).find(one => one.type === 'month')?.value ?? ''), at + 1] as const));
  const month = months.find(([name]) => /\p{L}{3}/u.test(name) && named.includes(name))?.[1];
  const year = numbers.find(one => one.length === 4);
  if (year === undefined) return undefined;
  if (month !== undefined) {
    const date = numbers.find(one => one.length <= 2);
    return date === undefined || numbers.length !== 2 ? undefined : day(Number(year), month, Number(date));
  }
  if (numbers.length !== 3) return undefined;
  const [first = '', second = '', third = ''] = numbers;
  if (first === year) return day(Number(year), Number(second), Number(third));
  if (third !== year) return undefined;
  const order = written(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(Date.UTC(2001, 1, 3)).map(one => one.type);
  return order.indexOf('month') < order.indexOf('day') ? day(Number(year), Number(first), Number(second)) : day(Number(year), Number(second), Number(first));
}

/** A day as a shape for a field: read and written as the field is left, never under a person's fingers. */
export function dateShape(locale: string, shows = '', display = ''): Shape {
  // As the date formatter writes `numeric`, and `date` with a short or a long month.
  const form: Intl.DateTimeFormatOptions =
    shows === 'numeric' ? { day: '2-digit', month: '2-digit', year: 'numeric' } : shows === 'date' ? { day: 'numeric', month: display === 'long' ? 'long' : 'short', year: 'numeric' } : { dateStyle: 'medium' };
  const out = written(locale, form);
  return {
    later: true,
    read: shown => (ISO.test(shown) ? shown : (readDate(shown, locale) ?? shown.trim())),
    write: plain => {
      const found = ISO.exec(plain);
      return found === null ? plain : out.format(new Date(`${plain}T00:00:00Z`));
    },
    before: (_, at) => at,
    after: (_, count) => count,
    complete: plain => ISO.test(plain),
  };
}
