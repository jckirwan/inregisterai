/**
 * The rules a constraint can name (record 0125): a closed list, coded once. Each has a card, one pure function and cases,
 * as a helper has. No rule holds words: a message is content, found by name.
 *
 * The check, the web runtime and `find` all read this one list. It knows no framework.
 */

/** What a rule's argument is: a count of characters or items, a number or day to compare with, or another input's name. */
export type RuleArg = 'length' | 'bound' | 'input';

/** What kind of value a rule can be on. */
export type RuleFit = 'text' | 'number' | 'yes or no' | 'list' | 'day';

/** One worked case: what is judged, with what, and whether it passes. `inputs` are the action's other values. */
export interface RuleCase {
  readonly value?: unknown;
  readonly args?: Readonly<Record<string, unknown>>;
  readonly inputs?: Readonly<Record<string, unknown>>;
  readonly passes: boolean;
}

export interface RuleCard {
  readonly purpose: string;
  /** What a person types to find it. */
  readonly asks: readonly string[];
  /** The arguments a constraint gives, exactly these. */
  readonly takes: Readonly<Record<string, RuleArg>>;
  readonly fits: readonly RuleFit[];
  readonly cases: readonly RuleCase[];
}

/** A constraint: one name for one rule and its arguments, as a state owner's file writes it. */
export interface Constraint {
  readonly rule: string;
  readonly [arg: string]: unknown;
}

type Holds = (value: unknown, args: Readonly<Record<string, unknown>>, inputs: Readonly<Record<string, unknown>>) => boolean;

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
  if (typeof bound === 'string') return isDay(value) && isDay(bound) ? Math.sign(value.localeCompare(bound)) : undefined;
  const number = numberOf(value);
  return Number.isFinite(number) && typeof bound === 'number' ? Math.sign(number - bound) : undefined;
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

const CODE: Readonly<Record<string, Holds>> = {
  required: value => !blank(value) && value !== false && !(Array.isArray(value) && value.length === 0),
  'min-length': (value, args) => blank(value) || lengthOf(value) >= Number(args['length']),
  'max-length': (value, args) => blank(value) || lengthOf(value) <= Number(args['length']),
  digits: value => text(value, words => /^[0-9]+$/.test(words)),
  email: value => text(value, words => EMAIL.test(words)),
  url: value => text(value, isUrl),
  'at-least': (value, args) => blank(value) || (compare(value, args['min']) ?? -1) >= 0,
  'at-most': (value, args) => blank(value) || (compare(value, args['max']) ?? 1) <= 0,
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
};

/** Whether this copy of the product has code for a rule. A site built on an older one may be sent a newer name. */
export const knowsRule = (rule: string): boolean => Object.hasOwn(CODE, rule);

/** Whether a value fits a rule. A name that is not a rule refuses nothing: the check names it, and the backend checks again. */
export function ruleHolds(rule: string, value: unknown, args: Readonly<Record<string, unknown>>, inputs: Readonly<Record<string, unknown>>): boolean {
  const code = Object.hasOwn(CODE, rule) ? CODE[rule] : undefined;
  return code === undefined || code(value, args, inputs);
}
