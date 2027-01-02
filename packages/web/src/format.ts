import { ownValue } from './own.ts';
import type { Formatter, FormatterKind, PluralForms, Words } from '@inregister/definition';

/** Each number format made once: making one costs far more than using it, and a long list uses the same few thousands of times. */
const numberFormats = new Map<string, Intl.NumberFormat>();

export function numberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale} ${JSON.stringify(options ?? {})}`;
  let made = numberFormats.get(key);
  if (made === undefined) numberFormats.set(key, (made = new Intl.NumberFormat(locale, options)));
  return made;
}

/**
 * The web's code for every kind of formatter (0067). A named formatter is one of these kinds with its settings, read from
 * `formatters.json`, so a site adds its own without code. Each writes a value as words for one language and region with the
 * platform's own `Intl`. A value that is missing, or not the kind of value the formatter shows, gives the language's one word
 * for a missing value.
 */

/** The language a value is written for: its tag, with a region when the page has one, and its words. */
export interface FormatLanguage {
  /** A language tag, such as `en` or `en-NZ`. */
  readonly locale: string;
  readonly words: Words;
}

export type Settings = Omit<Formatter, 'purpose' | 'cases'>;
type Code = (value: unknown, settings: Settings, args: Readonly<Record<string, unknown>>, language: FormatLanguage) => string | undefined;

/** A number that can be shown: a finite number, or text that is one, such as a value read from an address. */
function numberOf(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const read = Number(value);
    return Number.isFinite(read) ? read : undefined;
  }
  return undefined;
}

/** Digits after the point for this value: the first step it is below, or the formatter's own precision. */
function digitsFor(value: number, settings: Settings): Intl.NumberFormatOptions {
  const step = (settings.steps ?? []).find(one => Math.abs(value) < one.below);
  const precision = step?.precision ?? settings.precision;
  return precision === undefined ? {} : { minimumFractionDigits: precision, maximumFractionDigits: precision };
}

/** The signs each name of `marks` writes: between thousands, and before the digits after the point. */
const MARKS: Readonly<Record<string, readonly [group: string, decimal: string]>> = {
  'comma-point': [',', '.'],
  'point-comma': ['.', ','],
  'space-comma': ['\u00a0', ','],
  'space-point': ['\u00a0', '.'],
  'apostrophe-point': ['’', '.'],
};

/** A number written with the formatter's options, and its own sign, grouping and marks (0211). */
function writeNumber(number: number, settings: Settings, options: Intl.NumberFormatOptions, locale: string): string {
  const all: Intl.NumberFormatOptions = {
    ...options,
    ...(settings.sign === 'always' ? { signDisplay: 'exceptZero' as const } : {}),
    ...(settings.grouping === false ? { useGrouping: false } : {}),
  };
  const format = numberFormat(locale, all);
  const marks = settings.marks === undefined ? undefined : MARKS[settings.marks];
  if (marks === undefined) return format.format(number);
  return format
    .formatToParts(number)
    .map(part => (part.type === 'group' ? marks[0] : part.type === 'decimal' ? marks[1] : part.value))
    .join('');
}

/** A place in an order, written with the forms of a word, such as 15th. */
function placed(number: number, forms: PluralForms, locale: string): string | undefined {
  const form = forms[new Intl.PluralRules(locale, { type: 'ordinal' }).select(number)] ?? forms.other;
  return form?.replace(/\{count\}/g, numberFormat(locale).format(number));
}

/** A shared word that is one text, or nothing. */
function wordOf(words: Words, key: string | undefined): string | undefined {
  const word = key === undefined ? undefined : ownValue(words, key);
  return typeof word === 'string' ? word : undefined;
}

/** The forms of a word, or none when the language does not have it as a word with forms. */
function formsOf(words: Words, key: string | undefined): PluralForms | undefined {
  const word = key === undefined ? undefined : ownValue(words, key);
  return word === undefined || typeof word === 'string' ? undefined : word;
}

/** What a time is, as milliseconds: a number is milliseconds, text is a date the platform reads. */
function timeOf(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const read = Date.parse(value);
  return Number.isNaN(read) ? undefined : read;
}

/** The largest unit a span of time has at least one of, so "3 days ago" and not "259,200 seconds ago". */
const SPANS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

const MINUTES_IN: Readonly<Record<string, number>> = { seconds: 1 / 60, minutes: 1, hours: 60 };

/** What a date formatter that shows no day of a month also takes: a month, such as 2026-12. */
const MONTHLY: ReadonlySet<string> = new Set(['month', 'month-name', 'year']);

/** The parts of a date each `shows` asks `Intl` for. A part named on its own is written in full unless the formatter says short. */
function dateParts(shows: string, display: Settings['display']): Intl.DateTimeFormatOptions {
  const full = display ?? 'long';
  const month = display === 'long' ? 'long' : 'short';
  switch (shows) {
    // A month and its year is a heading, so its name is written out unless the formatter says short. In the Gregorian
    // calendar, as a calendar of days is (0086). So are the other parts a page draws a calendar of its own with (0178).
    case 'month':
      return { month: display === undefined || display === 'long' ? 'long' : 'short', year: 'numeric', calendar: 'gregory' };
    case 'month-name':
      return { month: full, calendar: 'gregory' };
    case 'year':
      return { year: 'numeric', calendar: 'gregory' };
    case 'weekday':
      return { weekday: full, calendar: 'gregory' };
    case 'day':
      return { day: 'numeric', calendar: 'gregory' };
    case 'weekday-date':
      return { weekday: month, day: 'numeric', month, calendar: 'gregory' };
    case 'numeric':
      return { day: '2-digit', month: '2-digit', year: 'numeric' };
    case 'time':
      return { hour: 'numeric', minute: '2-digit' };
    case 'day-month':
      return { day: 'numeric', month };
    case 'date-time':
      return { day: 'numeric', month, year: 'numeric', hour: 'numeric', minute: '2-digit' };
    default:
      return { day: 'numeric', month, year: 'numeric' };
  }
}

const KINDS: Readonly<Record<FormatterKind, Code>> = {
  number: (value, settings, _args, { locale }) => {
    const number = numberOf(value);
    return number === undefined ? undefined : writeNumber(number, settings, digitsFor(number, settings), locale);
  },
  money: (value, settings, args, { locale }) => {
    const number = numberOf(value);
    if (number === undefined) return undefined;
    const given = typeof args['currency'] === 'string' && args['currency'] !== '' ? args['currency'] : settings.currency;
    try {
      // Left out, the digits are the currency's own: two for most, none for yen.
      if (given !== undefined) return writeNumber(number, settings, { style: 'currency', currency: given, ...digitsFor(number, settings) }, locale);
    } catch {
      // A currency code the platform does not know. Show the plain number.
    }
    return writeNumber(number, settings, digitsFor(number, settings), locale);
  },
  // A share of one: 0.25 is 25%. Up to two digits after the point unless the formatter says.
  percent: (value, settings, _args, { locale }) => {
    const number = numberOf(value);
    if (number === undefined) return undefined;
    const digits = digitsFor(number * 100, settings);
    return writeNumber(number, settings, { style: 'percent', ...(Object.keys(digits).length === 0 ? { maximumFractionDigits: 2 } : digits) }, locale);
  },
  // Hours and minutes, each written by the language, joined as the parts of one amount: "2 hr, 30 min".
  duration: (value, settings, _args, { locale }) => {
    const number = numberOf(value);
    if (number === undefined || number < 0) return undefined;
    const total = Math.round(number * (MINUTES_IN[settings.unit ?? 'minutes'] ?? 1));
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    // As a clock writes it, to the second: 1:02:03, or 02:03 under an hour, and 0:02:03 with its hour kept.
    if (settings.clock === true) {
      const seconds = Math.round(number * (MINUTES_IN[settings.unit ?? 'minutes'] ?? 1) * 60);
      const two = numberFormat(locale, { minimumIntegerDigits: 2 });
      const whole = Math.floor(seconds / 3600);
      return [...(whole > 0 || settings.keephour === true ? [numberFormat(locale).format(whole)] : []), two.format(Math.floor(seconds / 60) % 60), two.format(seconds % 60)].join(':');
    }
    const unitDisplay = settings.display ?? 'short';
    const part = (count: number, unit: 'hour' | 'minute'): string => numberFormat(locale, { style: 'unit', unit, unitDisplay }).format(count);
    const parts = [...(hours > 0 ? [part(hours, 'hour')] : []), ...(minutes > 0 || hours === 0 ? [part(minutes, 'minute')] : [])];
    return new Intl.ListFormat(locale, { type: 'unit', style: unitDisplay }).format(parts);
  },
  // A large number made short, as an axis or a count shows it: 12K, 1.5M.
  compact: (value, settings, _args, { locale }) => {
    const number = numberOf(value);
    if (number === undefined) return undefined;
    return numberFormat(locale, { notation: 'compact', compactDisplay: settings.display === 'long' ? 'long' : 'short', ...(settings.precision === undefined ? {} : { maximumFractionDigits: settings.precision }) }).format(number);
  },
  // A place in an order, 1st or 3rd: the language's ordinal rules pick a form of the formatter's word, and the number goes at {count}.
  ordinal: (value, settings, _args, { locale, words }) => {
    const number = numberOf(value);
    const forms = formsOf(words, settings.word);
    if (number === undefined || !Number.isInteger(number) || forms === undefined) return undefined;
    return placed(number, forms, locale);
  },
  // Items joined as the language joins them: "a, b and c". A number among them is written as the language writes numbers.
  list: (value, settings, _args, { locale }) => {
    if (!Array.isArray(value)) return undefined;
    const numbers = numberFormat(locale);
    const items = (value as unknown[]).flatMap(item => (typeof item === 'string' && item.trim() !== '' ? [item] : typeof item === 'number' && Number.isFinite(item) ? [numbers.format(item)] : []));
    if (items.length === 0) return undefined;
    const type = settings.join === 'or' ? 'disjunction' : settings.join === 'unit' ? 'unit' : 'conjunction';
    return new Intl.ListFormat(locale, { type, style: settings.display ?? 'long' }).format(items);
  },
  // A day or a moment, written short: "25 Dec 2026", "Dec 25", "3:40 PM", or one part of it, such as its weekday. The parts
  // are asked for by name, since a language's own medium style may be all figures. A day with no time is the same day
  // everywhere. With `to`, both ends are written as the language writes a range.
  date: (value, settings, args, { locale, words }) => {
    const shows = settings.shows ?? 'date';
    // A quarter and its year, such as "Q3 2026", from 2026-Q3, a month or a day (0249). `Intl` writes no quarter, so the
    // words are the formatter's own, with its number and year at {quarter} and {year}.
    if (shows === 'quarter') {
      const found = typeof value === 'string' ? /^(\d{4})-(?:Q([1-4])|(0[1-9]|1[0-2])(?:-\d{2})?)$/.exec(value) : null;
      const word = wordOf(words, settings.word);
      if (found === null || word === undefined) return undefined;
      const quarter = found[2] === undefined ? Math.ceil(Number(found[3]) / 3) : Number(found[2]);
      const year = new Intl.DateTimeFormat(locale, { year: 'numeric', calendar: 'gregory', timeZone: 'UTC' }).format(new Date(`${found[1]}-01-01T00:00:00Z`));
      return word.replace('{quarter}', () => numberFormat(locale).format(quarter)).replace('{year}', () => year);
    }
    // A time of day alone, such as 15:40, is read for a formatter that shows only the time.
    const alone = shows === 'time' && typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value);
    const time = timeOf(alone ? `1970-01-01T${value as string}Z` : value);
    if (time === undefined) return undefined;
    // A month alone, such as 2026-12, is a value only for a formatter that shows no day.
    const whole = MONTHLY.has(shows) ? /^\d{4}-\d{2}(-\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/;
    const isDay = (one: unknown): boolean => typeof one === 'string' && whole.test(one);
    const day = isDay(value);
    const clocked = shows === 'time' || shows === 'date-time';
    const zoned = day || alone;
    // A day has no time to write.
    if ((shows === 'time' || shows === 'date-time') && day) return undefined;
    const format = new Intl.DateTimeFormat(locale, {
      ...dateParts(shows, settings.display),
      ...(clocked && settings.seconds === true ? { second: '2-digit' as const } : {}),
      ...(clocked && settings.hours !== undefined ? { hourCycle: settings.hours === '12' ? ('h12' as const) : ('h23' as const) } : {}),
      ...(zoned ? { timeZone: 'UTC' } : {}),
    });
    const to = args['to'] === undefined || args['to'] === '' ? undefined : timeOf(args['to']);
    // Ends that are not the same kind of date would be read in different zones, so only the first is written.
    const ends = to === undefined || isDay(args['to']) !== day || to < time ? undefined : to;
    // The language's own words, unless the formatter writes the day of the month or the half of the day in its own (0211).
    const forms = formsOf(words, settings.word);
    const halves = [wordOf(words, settings.am), wordOf(words, settings.pm)] as const;
    if (forms === undefined && halves[0] === undefined && halves[1] === undefined) return ends === undefined ? format.format(time) : format.formatRange(time, ends);
    const parts: readonly (Intl.DateTimeFormatPart & { readonly source?: string })[] = ends === undefined ? format.formatToParts(time) : format.formatRangeToParts(time, ends);
    return parts
      .map(part => {
        const at = new Date(part.source === 'endRange' && ends !== undefined ? ends : time);
        if (part.type === 'day' && forms !== undefined) return placed(zoned ? at.getUTCDate() : at.getDate(), forms, locale) ?? part.value;
        if (part.type === 'dayPeriod') return halves[(zoned ? at.getUTCHours() : at.getHours()) < 12 ? 0 : 1] ?? part.value;
        return part.value;
      })
      .join('');
  },
  // A measure with its unit, "12 km" or "80 km/h". The number is written as it is handed: it is never turned into another unit.
  unit: (value, settings, args, { locale }) => {
    const number = numberOf(value);
    const unit = typeof args['unit'] === 'string' && args['unit'] !== '' ? args['unit'] : settings.unit;
    // With no unit a bare number would read as something else, so it is missing instead. A unit the platform refuses throws.
    if (number === undefined || unit === undefined) return undefined;
    return writeNumber(number, settings, { style: 'unit', unit, unitDisplay: settings.display ?? 'short', ...digitsFor(number, settings) }, locale);
  },
  // How long ago or how soon, from now or from the time handed in as `now`: "3 days ago", "tomorrow".
  'relative-time': (value, settings, args, { locale }) => {
    const time = timeOf(value);
    if (time === undefined) return undefined;
    const now = args['now'] === undefined ? Date.now() : timeOf(args['now']);
    if (now === undefined) return undefined;
    const seconds = (time - now) / 1000;
    const [unit, size] = SPANS.find(([, one]) => Math.abs(seconds) >= one) ?? ['second', 1];
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: settings.display ?? 'long' }).format(Math.round(seconds / size), unit);
  },
};

/** The shared word for a missing value, `MISSING_WORD` in the definition. Written here so the runtime takes no code from the definition package. */
export const MISSING_WORD = 'format.missing';

/** The language's word for a missing value, or nothing where it has none. */
export function missingWord(words: Words): string {
  const word = words[MISSING_WORD];
  return typeof word === 'string' ? word : '';
}

const said = new Set<string>();

/**
 * Writes a value with a named formatter, for one language and region. A formatter the definition does not name is said once on
 * the console and shows the value as plain text: the check refuses it before it gets here (IR314).
 */
export function formatValue(name: string, formatters: Readonly<Record<string, Settings>>, value: unknown, args: Readonly<Record<string, unknown>>, language: FormatLanguage): string {
  const formatter = Object.hasOwn(formatters, name) ? formatters[name] : undefined;
  if (formatter === undefined) {
    if (!said.has(name) && said.size < 50) {
      said.add(name);
      console.warn(`InRegisterAi: there is no formatter named "${name}", so the value is shown as it is. Add it to formatters.json.`);
    }
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  }
  return formatWith(formatter, value, args, language);
}

/** Writes a value with a formatter's kind and settings. The `amount` atom writes its values with the same code. */
export function formatWith(formatter: Settings, value: unknown, args: Readonly<Record<string, unknown>>, language: FormatLanguage): string {
  const code = Object.hasOwn(KINDS, formatter.kind) ? KINDS[formatter.kind] : undefined;
  let written: string | undefined;
  try {
    written = code?.(value, formatter, args, language);
  } catch {
    // A setting the platform refuses, such as a language tag it cannot read. The value is missing as far as the reader goes.
    written = undefined;
  }
  return written ?? missingWord(language.words);
}

/** The language tag to write values for: the language, with the page's region when it has one, such as `en` and `NZ` as `en-NZ`. */
export function localeOf(language: string, region: string | undefined): string {
  if (region === undefined || region === '') return language;
  try {
    return new Intl.Locale(language, { region }).toString();
  } catch {
    return language;
  }
}
