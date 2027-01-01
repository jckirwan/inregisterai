/**
 * The rules a constraint can name (record 0125): a closed list, coded once. Each has a card, one pure function and cases,
 * as a helper has. No rule holds words: a message is content, found by name.
 *
 * The check, the web runtime and `find` all read this one list. It knows no framework.
 */

/**
 * What a rule's argument is: a count of characters or items, a number or day to compare with, another input's name, the
 * days that are closed (a list of them, or the reading call that gives the list), kinds of file, or a number of bytes.
 */
export type RuleArg = 'length' | 'bound' | 'input' | 'days' | 'types' | 'bytes';

/** What kind of value a rule can be on. */
/** `file` is what a file field holds: it is never part of a call, so it is judged by the field's name. */
export type RuleFit = 'text' | 'number' | 'yes or no' | 'list' | 'day' | 'file';

/** One worked case: what is judged, with what, and whether it passes. `inputs` are the action's other values. */
export interface RuleCase {
  readonly value?: unknown;
  readonly args?: Readonly<Record<string, unknown>>;
  readonly inputs?: Readonly<Record<string, unknown>>;
  /** The day it is, for a rule that asks. */
  readonly today?: string;
  readonly passes: boolean;
}

export interface RuleCard {
  readonly purpose: string;
  /** What a person types to find it. */
  readonly asks: readonly string[];
  /** The arguments a constraint gives, exactly these. */
  readonly takes: Readonly<Record<string, RuleArg>>;
  readonly fits: readonly RuleFit[];
  /** Arguments a constraint may give and need not. */
  readonly optional?: Readonly<Record<string, RuleArg>>;
  readonly cases: readonly RuleCase[];
}

/** A constraint: one name for one rule and its arguments, as a state owner's file writes it. */
export interface Constraint {
  readonly rule: string;
  readonly [arg: string]: unknown;
}

type Holds = (value: unknown, args: Readonly<Record<string, unknown>>, inputs: Readonly<Record<string, unknown>>, today: () => string) => boolean;

/** Today where the person is, on their own calendar, as the calendar block has it (0086). */
function localDay(): string {
  const now = new Date();
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${String(now.getFullYear()).padStart(4, '0')}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether words are a day that there is, written as `2026-03-09`. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const parts = DAY.exec(value);
  if (parts === null) return false;
  const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  const made = new Date(Date.UTC(2000, month - 1, day));
  made.setUTCFullYear(year);
  return made.getUTCMonth() === month - 1 && made.getUTCDate() === day;
}

/** Nothing was given. Every rule but `required` and `matches` passes it, as the browser does with an empty field. */
const blank = (value: unknown): boolean => value === undefined || value === null || value === '';

/** A number, or words that are one. A field sends words. */
const numberOf = (value: unknown): number => (typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN);

/** Characters as the browser counts them for `maxlength`, or items in a list. */
const lengthOf = (value: unknown): number => (typeof value === 'string' || Array.isArray(value) ? value.length : Number.NaN);

/** -1, 0 or 1 for a value against a bound, both numbers or both days. `undefined` when the value is not of the bound's kind. */
function compare(value: unknown, bound: unknown): number | undefined {
  if (typeof bound === 'string') return isDay(value) && isDay(bound) ? Math.sign(value.localeCompare(bound, 'en')) : undefined;
  const number = numberOf(value);
  return Number.isFinite(number) && typeof bound === 'number' ? Math.sign(number - bound) : undefined;
}

/** A day, a time of day, or both, as a date field, a time field and a moment write them. */
const WHEN = /^(?=.)(\d{4}-\d{2}-\d{2})?T?(\d{2}:\d{2}(?::\d{2})?)?$/;

/** A day, a time or a moment in words that sort, with its seconds written, and which of the two parts it has. */
function moment(value: unknown): { readonly kind: string; readonly words: string } | undefined {
  const [, day, time] = (typeof value === 'string' ? WHEN.exec(value) : null) ?? [];
  if ((day === undefined && time === undefined) || (day !== undefined && !isDay(day))) return undefined;
  const full = time?.length === 5 ? `${time}:00` : time;
  return { kind: `${day === undefined}${full === undefined}`, words: `${day ?? ''}T${full ?? ''}` };
}

const EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

function isUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

const text = (value: unknown, is: (words: string) => boolean): boolean => blank(value) || (typeof value === 'string' && is(value));

/**
 * The closed day that stands in the way of a day, or of every day from the input `from` names up to it, with its reason when
 * it has one. A range never passes over a closed day.
 */
function closedOn(args: Readonly<Record<string, unknown>>, value: string, inputs: Readonly<Record<string, unknown>>): { readonly reason?: string } | undefined {
  const name = args['from'];
  const given = typeof name === 'string' && Object.hasOwn(inputs, name) ? inputs[name] : undefined;
  const from = isDay(given) && given <= value ? given : value;
  // Days a call has not answered yet close nothing: the backend checks again.
  const days: readonly unknown[] = Array.isArray(args['days']) ? args['days'] : [];
  let found: { day: string; reason?: string } | undefined;
  for (const one of days) {
    const { date, to, reason } = (typeof one === 'object' && one !== null ? one : {}) as Record<string, unknown>;
    if (!isDay(date)) continue;
    const last = isDay(to) && to > date ? to : date;
    if (date > value || last < from) continue;
    const day = date < from ? from : date;
    if (found === undefined || day < found.day) found = { day, ...(typeof reason === 'string' && reason.trim() !== '' ? { reason } : {}) };
  }
  return found;
}

/** The reason of the closed day that refuses a value, when the day has one of its own. */
export function closedReason(args: Readonly<Record<string, unknown>>, value: unknown, inputs: Readonly<Record<string, unknown>>): string | undefined {
  return isDay(value) ? closedOn(args, value, inputs)?.reason : undefined;
}

/** Every chosen file passes, as the browser describes it: its `type` and `size`. With no file there is nothing to refuse. */
const everyFile = (value: unknown, is: (file: { readonly type: string; readonly size: number }) => boolean): boolean =>
  blank(value) || (Array.isArray(value) && value.every(one => typeof one === 'object' && one !== null && is({ type: String((one as { type?: unknown }).type ?? ''), size: Number((one as { size?: unknown }).size) })));

/** Whether a media type is one of those asked for. `image/*` takes every image. */
const typeIn = (type: string, types: unknown): boolean => Array.isArray(types) && types.some(wanted => typeof wanted === 'string' && (wanted.endsWith('/*') ? type.toLowerCase().startsWith(wanted.slice(0, -1).toLowerCase()) : type.toLowerCase() === wanted.toLowerCase()));

const CODE: Readonly<Record<string, Holds>> = {
  required: value => !blank(value) && value !== false && !(Array.isArray(value) && value.length === 0),
  'min-length': (value, args) => blank(value) || lengthOf(value) >= Number(args['length']),
  'max-length': (value, args) => blank(value) || lengthOf(value) <= Number(args['length']),
  digits: value => text(value, words => /^[0-9]+$/.test(words)),
  email: value => text(value, words => EMAIL.test(words)),
  url: value => text(value, isUrl),
  'at-least': (value, args) => blank(value) || (compare(value, args['min']) ?? -1) >= 0,
  'at-most': (value, args) => blank(value) || (compare(value, args['max']) ?? 1) <= 0,
  'not-past': (value, _args, _inputs, today) => blank(value) || (isDay(value) && value >= today()),
  'open-day': (value, args, inputs) => blank(value) || (isDay(value) && closedOn(args, value, inputs) === undefined),
  'file-type': (value, args) => everyFile(value, file => typeIn(file.type, args['types'])),
  'file-size': (value, args) => everyFile(value, file => file.size <= Number(args['bytes'])),
  'not-below': (value, args, inputs) => {
    const field = String(args['field']);
    const other = Object.hasOwn(inputs, field) ? inputs[field] : undefined;
    // With either one empty there is nothing to set side by side. `required` says so of the one that must be given.
    if (blank(value) || blank(other)) return true;
    const [one, two] = [moment(value), moment(other)];
    // Days, times and moments are written so that their words sort as they fall. One of another kind, or a day that does not exist, is refused.
    if (one !== undefined) return two !== undefined && one.kind === two.kind && one.words >= two.words;
    return numberOf(value) >= numberOf(other);
  },
  matches: (value, args, inputs) => {
    const field = String(args['field']);
    const other = Object.hasOwn(inputs, field) ? inputs[field] : undefined;
    return JSON.stringify(value ?? '') === JSON.stringify(other ?? '');
  },
};

export const CONSTRAINT_RULES: Readonly<Record<string, RuleCard>> = {
  required: {
    purpose: 'Something must be given: words, a number, a ticked box or at least one item.',
    asks: ['required field', 'field must be filled'],
    takes: {},
    fits: ['text', 'number', 'yes or no', 'list'],
    cases: [
      { value: 'a', passes: true },
      { value: 0, passes: true },
      { value: '', passes: false },
      { passes: false },
      { value: false, passes: false },
      { value: [], passes: false },
    ],
  },
  'min-length': {
    purpose: 'At least so many characters, or items in a list.',
    asks: ['minimum length', 'shortest password'],
    takes: { length: 'length' },
    fits: ['text', 'list'],
    cases: [
      { value: 'abc', args: { length: 3 }, passes: true },
      { value: '', args: { length: 3 }, passes: true },
      { value: 'ab', args: { length: 3 }, passes: false },
      { value: ['a'], args: { length: 2 }, passes: false },
    ],
  },
  'max-length': {
    purpose: 'At most so many characters, or items in a list.',
    asks: ['maximum length', 'character limit'],
    takes: { length: 'length' },
    fits: ['text', 'list'],
    cases: [
      { value: 'abc', args: { length: 3 }, passes: true },
      { value: 'abcd', args: { length: 3 }, passes: false },
      { value: ['a', 'b'], args: { length: 1 }, passes: false },
    ],
  },
  digits: {
    purpose: 'Only the digits 0 to 9.',
    asks: ['digits only', 'numbers only'],
    takes: {},
    fits: ['text'],
    cases: [
      { value: '042', passes: true },
      { value: '', passes: true },
      { value: '4.2', passes: false },
      { value: '-1', passes: false },
    ],
  },
  email: {
    purpose: 'An email address, as a browser reads one.',
    asks: ['valid email', 'email validation'],
    takes: {},
    fits: ['text'],
    cases: [
      { value: 'ada@example.com', passes: true },
      { value: '', passes: true },
      { value: 'ada', passes: false },
      { value: 'ada@', passes: false },
    ],
  },
  url: {
    purpose: 'A whole web address, with its scheme.',
    asks: ['valid url', 'web address validation'],
    takes: {},
    fits: ['text'],
    cases: [
      { value: 'https://example.com/a', passes: true },
      { value: '', passes: true },
      { value: 'example.com', passes: false },
    ],
  },
  'at-least': {
    purpose: 'A number or a day that is no less than "min".',
    asks: ['minimum value', 'earliest date'],
    takes: { min: 'bound' },
    fits: ['number', 'day'],
    cases: [
      { value: 5, args: { min: 5 }, passes: true },
      { value: '7', args: { min: 5 }, passes: true },
      { value: '', args: { min: 5 }, passes: true },
      { value: 4, args: { min: 5 }, passes: false },
      { value: 'seven', args: { min: 5 }, passes: false },
      { value: '2026-03-09', args: { min: '2026-03-09' }, passes: true },
      { value: '2026-03-08', args: { min: '2026-03-09' }, passes: false },
      { value: '2026-02-30', args: { min: '2026-01-01' }, passes: false },
    ],
  },
  'at-most': {
    purpose: 'A number or a day that is no more than "max".',
    asks: ['maximum value', 'latest date'],
    takes: { max: 'bound' },
    fits: ['number', 'day'],
    cases: [
      { value: 5, args: { max: 5 }, passes: true },
      { value: '6', args: { max: 5 }, passes: false },
      { value: '2026-03-10', args: { max: '2026-03-09' }, passes: false },
    ],
  },
  'not-past': {
    purpose: 'A day that is today or later, where the person is.',
    asks: ['not in the past', 'today or later'],
    takes: {},
    fits: ['day'],
    cases: [
      { value: '2026-03-09', today: '2026-03-09', passes: true },
      { value: '2026-03-10', today: '2026-03-09', passes: true },
      { value: '', today: '2026-03-09', passes: true },
      { value: '2026-03-08', today: '2026-03-09', passes: false },
      { value: 'soon', today: '2026-03-09', passes: false },
    ],
  },
  'open-day': {
    purpose: 'A day that is not closed. "days" lists the closed ones, or names the reading call that does. With "from", no day between that input and this one may be closed.',
    asks: ['closed days', 'unavailable dates'],
    takes: { days: 'days' },
    optional: { from: 'input' },
    fits: ['day'],
    cases: [
      { value: '2026-12-27', args: { days: [{ date: '2026-12-24', to: '2026-12-26' }] }, passes: true },
      { value: '', args: { days: [{ date: '2026-12-25' }] }, passes: true },
      { value: '2026-12-28', args: { days: [{ date: '2026-12-25' }], from: 'arrive' }, inputs: { arrive: '2026-12-26' }, passes: true },
      { value: '2026-12-25', args: { days: { call: 'closed.list' } }, passes: true },
      { value: '2026-12-25', args: { days: [{ date: '2026-12-24', to: '2026-12-26' }] }, passes: false },
      { value: '2026-12-28', args: { days: [{ date: '2026-12-25' }], from: 'arrive' }, inputs: { arrive: '2026-12-20' }, passes: false },
    ],
  },
  'file-type': {
    purpose: 'Only files of these media types, as the browser gives them, such as "application/pdf" or "image/*". The browser reads the name, not the content, so the backend must check the file again.',
    asks: ['file type', 'allowed upload types'],
    takes: { types: 'types' },
    fits: ['file'],
    cases: [
      { value: [{ type: 'application/pdf', size: 1 }], args: { types: ['application/pdf'] }, passes: true },
      { value: [{ type: 'image/png', size: 1 }], args: { types: ['image/*'] }, passes: true },
      { value: [], args: { types: ['image/*'] }, passes: true },
      { value: [{ type: 'image/png', size: 1 }, { type: 'text/html', size: 1 }], args: { types: ['image/*'] }, passes: false },
      { value: [{ type: '', size: 1 }], args: { types: ['image/*'] }, passes: false },
    ],
  },
  'file-size': {
    purpose: 'No file bigger than "bytes". The backend must check the size again.',
    asks: ['file size limit', 'maximum upload size'],
    takes: { bytes: 'bytes' },
    fits: ['file'],
    cases: [
      { value: [{ type: 'image/png', size: 100 }], args: { bytes: 100 }, passes: true },
      { value: [], args: { bytes: 100 }, passes: true },
      { value: [{ type: 'image/png', size: 1 }, { type: 'image/png', size: 101 }], args: { bytes: 100 }, passes: false },
    ],
  },
  matches: {
    purpose: 'The same as another input of the same action, such as a password typed twice.',
    asks: ['passwords match', 'password must match', 'confirm password', 'repeat password'],
    takes: { field: 'input' },
    fits: ['text', 'number', 'yes or no', 'list', 'day'],
    cases: [
      { value: 'a', args: { field: 'password' }, inputs: { password: 'a' }, passes: true },
      { args: { field: 'password' }, inputs: {}, passes: true },
      { value: '', args: { field: 'password' }, inputs: { password: 'a' }, passes: false },
      { value: 'a', args: { field: 'password' }, inputs: { password: 'b' }, passes: false },
    ],
  },
  'not-below': {
    purpose: 'A number, a day or a time that is no less than another input of the same action, such as the end of a stay and its start. The page holds it. The backend must check it again.',
    asks: ['end date after start date', 'end time after start time', 'compare two fields', 'greater than another field', 'to not less than from'],
    takes: { field: 'input' },
    fits: ['text', 'number', 'day'],
    cases: [
      { value: '2026-03-10', args: { field: 'from' }, inputs: { from: '2026-03-09' }, passes: true },
      { value: '2026-03-08', args: { field: 'from' }, inputs: { from: '2026-03-09' }, passes: false },
      { value: '09:00', args: { field: 'from' }, inputs: { from: '09:00:00' }, passes: true },
      { value: '2026-99-99', args: { field: 'from' }, inputs: { from: '2026-03-09' }, passes: false },
      { value: 'T', args: { field: 'from' }, inputs: { from: 'T' }, passes: false },
      { value: '09:00', args: { field: 'from' }, inputs: { from: '17:00' }, passes: false },
      { value: '2026-03-09T17:00', args: { field: 'from' }, inputs: { from: '2026-03-09T09:00' }, passes: true },
      { value: '9', args: { field: 'least' }, inputs: { least: '10' }, passes: false },
      { value: '', args: { field: 'from' }, inputs: { from: '2026-03-09' }, passes: true },
      { value: '4', args: { field: 'least' }, inputs: {}, passes: true },
    ],
  },
};

/** Whether this copy of the product has code for a rule. A site built on an older one may be sent a newer name. */
export const knowsRule = (rule: string): boolean => Object.hasOwn(CODE, rule);

/** Whether a value fits a rule. A name that is not a rule refuses nothing: the check names it, and the backend checks again. */
export function ruleHolds(rule: string, value: unknown, args: Readonly<Record<string, unknown>>, inputs: Readonly<Record<string, unknown>>, today?: string): boolean {
  const code = Object.hasOwn(CODE, rule) ? CODE[rule] : undefined;
  return code === undefined || code(value, args, inputs, () => today ?? localDay());
}
