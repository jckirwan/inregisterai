import { CLOCK_HOURS, DATE_SHOWS, DURATION_UNITS, FORMATTER_ARGS, FORMATTER_DISPLAYS, FORMATTER_KINDS, FORMATTER_SETTINGS, LIST_JOINS, MISSING_WORD, NUMBER_MARKS, NUMBER_SIGNS, ownValue } from '@inregister/definition';
import type { Bind, Definition, Formatter, FormatterKind, Schema } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestIn } from './lookup.ts';

/**
 * Named formatters (0067): how a value is shown as words, for the page's language and region. A structure never formats a value
 * itself. It names a formatter with `as`, and the formatter's card says which kind it is and how it writes.
 *
 * IR314 a bind's `as` names a formatter that does not exist (raised in walk.ts)
 * IR315 a formatter's card is wrong: a kind that is not coded, a setting its kind does not take, or no worked cases
 * IR316 a bind shown by a formatter is wrong: a helper as well, an arg its kind does not take, money with no currency or a unit formatter with no unit, or a
 *       value of a kind it cannot show (raised in walk.ts)
 * IR208 a formatter needs a word the default language does not have (raised in text.ts)
 */
export function checkFormatters(definition: Definition): Problem[] {
  const out = problemList();
  for (const [name, formatter] of Object.entries(definition.formatters ?? {})) checkCard(name, formatter, out);
  return out;
}

const isKind = (kind: unknown): kind is FormatterKind => typeof kind === 'string' && (FORMATTER_KINDS as readonly string[]).includes(kind);
const isDigits = (value: unknown): boolean => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 20;

function knownCurrency(code: unknown): boolean {
  if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) return false;
  try {
    return Intl.supportedValuesOf('currency').includes(code);
  } catch {
    return true;
  }
}

/** True for a unit `Intl` can write: one it knows, or two of them joined by `-per-`. */
function knownUnit(unit: unknown): boolean {
  if (typeof unit !== 'string') return false;
  try {
    new Intl.NumberFormat('en', { style: 'unit', unit });
    return true;
  } catch {
    return false;
  }
}

function knownLanguage(tag: unknown): boolean {
  if (typeof tag !== 'string' || tag === '') return false;
  try {
    return Intl.getCanonicalLocales(tag).length === 1;
  } catch {
    return false;
  }
}

function checkCard(name: string, formatter: Formatter, out: Problem[]): void {
  const where = `formatters.json: ${name}`;
  const fail = (message: string, fix: string, at = where): void => {
    out.push(error('IR315', message, at, fix));
  };
  if (!isKind(formatter.kind)) {
    fail(`The formatter "${name}" is of the kind "${String(formatter.kind)}", which no platform codes.`, `Use one of ${quoteList(FORMATTER_KINDS)}. A new kind is a change to the product, not to a definition.`);
    return;
  }
  const takes = FORMATTER_SETTINGS[formatter.kind];
  for (const key of Object.keys(formatter)) {
    if (['purpose', 'kind', 'cases'].includes(key) || takes.includes(key)) continue;
    fail(`The formatter "${name}" sets "${key}", which a ${formatter.kind} formatter does not take.`, takes.length > 0 ? `A ${formatter.kind} formatter takes ${quoteList(takes)}. Remove "${key}".` : `A ${formatter.kind} formatter takes no settings. Remove "${key}".`, `${where}.${key}`);
  }
  if (typeof formatter.purpose !== 'string' || formatter.purpose.trim() === '') fail(`The formatter "${name}" does not say what it is for.`, 'Add "purpose": one plain sentence that says what it shows, so a writer can find it.');
  if (formatter.precision !== undefined && !isDigits(formatter.precision)) fail(`The formatter "${name}" has a precision of ${JSON.stringify(formatter.precision)}.`, 'Give "precision" as a whole number of digits after the point, from 0 to 20.', `${where}.precision`);
  if (formatter.steps !== undefined) {
    const good = Array.isArray(formatter.steps) && formatter.steps.every(step => typeof step?.below === 'number' && isDigits(step.precision));
    if (!good) fail(`The steps of the formatter "${name}" are not a list of { "below", "precision" }.`, 'Give each step a size it applies below and a whole number of digits, such as { "below": 10, "precision": 1 }.', `${where}.steps`);
  }
  if (formatter.currency !== undefined && !knownCurrency(formatter.currency)) fail(`The formatter "${name}" names the currency ${JSON.stringify(formatter.currency)}, which is not a currency code.`, 'Give an ISO 4217 code in capitals, such as "NZD" or "EUR", or leave it out and hand "currency" in the bind\'s args.', `${where}.currency`);
  const oneOf = (key: 'unit' | 'display' | 'join' | 'shows' | 'sign' | 'marks' | 'hours', allowed: readonly string[]): void => {
    const value = formatter[key];
    if (value !== undefined && !allowed.includes(value)) fail(`The formatter "${name}" sets "${key}" to ${JSON.stringify(value)}.`, `Use one of ${quoteList(allowed)}.`, `${where}.${key}`);
  };
  if (formatter.kind === 'duration') oneOf('unit', DURATION_UNITS);
  if (formatter.kind === 'unit' && formatter.unit !== undefined && !knownUnit(formatter.unit)) {
    fail(`The formatter "${name}" names the unit ${JSON.stringify(formatter.unit)}, which the platform cannot write.`, 'Give the unit by its Intl name, one thing and in the singular, such as "kilometer", "kilogram", "celsius" or "kilometer-per-hour". Or leave it out and hand "unit" in the bind\'s args.', `${where}.unit`);
  }
  oneOf('display', FORMATTER_DISPLAYS);
  oneOf('join', LIST_JOINS);
  oneOf('shows', DATE_SHOWS);
  oneOf('sign', NUMBER_SIGNS);
  oneOf('marks', NUMBER_MARKS);
  oneOf('hours', CLOCK_HOURS);
  for (const key of ['grouping', 'clock', 'keephour', 'seconds'] as const) {
    if (formatter[key] !== undefined && typeof formatter[key] !== 'boolean') fail(`The formatter "${name}" sets "${key}" to ${JSON.stringify(formatter[key])}.`, 'Use true or false.', `${where}.${key}`);
  }
  if (formatter.keephour === true && formatter.clock !== true) fail(`The formatter "${name}" keeps its hour and is not written as a clock.`, 'Add "clock": true, or remove "keephour".', `${where}.keephour`);
  if (formatter.kind === 'ordinal' && (typeof formatter.word !== 'string' || formatter.word === '')) {
    fail(`The ordinal formatter "${name}" names no word.`, 'Add "word": the shared word whose forms place the number at {count}, one form for each ordinal rule of the language, such as { "one": "{count}st", "other": "{count}th" }.');
  }
  if (formatter.shows === 'quarter' && (typeof formatter.word !== 'string' || formatter.word === '')) {
    fail(`The formatter "${name}" shows a quarter and names no word.`, 'Add "word": the shared word a quarter is written with, with {quarter} and {year}, such as "Q{quarter} {year}".');
  }
  const cases = Array.isArray(formatter.cases) ? formatter.cases : [];
  if (cases.length === 0) {
    fail(`The formatter "${name}" has no worked cases. Without them no platform can prove its version writes the right words.`, 'Add "cases": a list of { "value", "language", "gives" } examples, in more than one language, with a missing value among them.');
    return;
  }
  cases.forEach((example, index) => {
    const at = `${where}.cases[${index}]`;
    // Cards arrive through the door, so a case may be anything.
    if (typeof example !== 'object' || example === null) {
      fail(`A worked case of the formatter "${name}" is not a case.`, 'Give each as { "value", "language", "gives" }.', at);
      return;
    }
    if (!knownLanguage(example.language)) fail(`A worked case of the formatter "${name}" is in ${JSON.stringify(example.language)}, which is not a language tag.`, 'Give a language such as "en", or a language with a region, such as "en-NZ".', `${at}.language`);
    if (typeof example.gives !== 'string') fail(`A worked case of the formatter "${name}" gives something that is not words.`, 'A formatter always gives words: write "gives" as text.', `${at}.gives`);
    for (const arg of Object.keys(example.args ?? {})) {
      if (!FORMATTER_ARGS[formatter.kind].includes(arg)) fail(`A worked case of the formatter "${name}" hands it "${arg}", which a ${formatter.kind} formatter does not take.`, argsFix(formatter.kind), `${at}.args.${arg}`);
    }
  });
}

function argsFix(kind: FormatterKind): string {
  const args = FORMATTER_ARGS[kind];
  return args.length > 0 ? `A ${kind} formatter takes ${quoteList(args)}.` : `A ${kind} formatter is handed nothing but the value. Remove "args".`;
}

/** What each kind can show. A shape the check cannot read is let through: the formatter shows the missing word for it. */
function fitsKind(kind: FormatterKind, shape: Schema): boolean {
  const types = (Array.isArray(shape.type) ? shape.type : [shape.type]).filter((type): type is string => typeof type === 'string');
  if (types.length === 0) return true;
  const allowed = kind === 'list' ? ['array'] : kind === 'relative-time' || kind === 'date' ? ['string', 'number', 'integer', 'null'] : ['number', 'integer', 'string', 'null'];
  return types.some(type => allowed.includes(type));
}

/**
 * The problems with a bind shown by a formatter, given the shape of the value it points at, when known. Returns the shape the
 * bind gives: always words.
 */
export function formattedShape(definition: Definition, bind: Bind, given: Schema | undefined, where: string, out: Problem[]): Schema | undefined {
  const name = String(bind.as);
  const formatters = definition.formatters ?? {};
  const formatter = Object.hasOwn(formatters, name) ? formatters[name] : undefined;
  if (bind.via !== undefined) {
    out.push(error('IR316', `"${bind.$bind}" is passed through the helper "${bind.via}" and shown by the formatter "${name}". A bind does one or the other.`, where, 'Keep "as" and take "via" away. A formatter shows the missing word for a value that is left out, so "or" is not needed.'));
  }
  if (formatter === undefined) {
    const close = closestIn(definition, name, formatters);
    const names = Object.keys(formatters);
    const fix =
      close.length > 0
        ? `Use a formatter that exists. The closest ${close.length === 1 ? 'is' : 'are'} ${quoteList(close)}.`
        : names.length > 0
          ? `Use one of ${quoteList(names)}, or add your own to formatters.json first, with its kind, its settings and worked cases.`
          : 'Add the formatter to formatters.json first, with its kind, its settings and worked cases.';
    out.push(error('IR314', `"${bind.$bind}" is shown by a formatter called "${name}", which does not exist.`, where, fix));
    return { type: 'string' };
  }
  if (!isKind(formatter.kind)) return { type: 'string' };
  const args = bind.args ?? {};
  for (const arg of Object.keys(args)) {
    if (!FORMATTER_ARGS[formatter.kind].includes(arg)) out.push(error('IR316', `The formatter "${name}" is handed "${arg}", which a ${formatter.kind} formatter does not take.`, `${where}.args.${arg}`, argsFix(formatter.kind)));
  }
  if (formatter.kind === 'money' && formatter.currency === undefined && !('currency' in args)) {
    out.push(error('IR316', `"${bind.$bind}" is shown as money by "${name}", but nothing says which currency.`, where, `Hand the currency in the bind, such as { "@${bind.$bind} as ${name}": { "currency": "@order.currency" } }, or use a formatter that names one.`));
  }
  if (formatter.kind === 'unit' && formatter.unit === undefined && !('unit' in args)) {
    out.push(error('IR316', `"${bind.$bind}" is shown with a unit by "${name}", but nothing says which unit.`, where, `Hand the unit in the bind, such as { "@${bind.$bind} as ${name}": { "unit": "kilometer" } }, or use a formatter that names one.`));
  }
  if (given !== undefined && !fitsKind(formatter.kind, given)) {
    out.push(error('IR316', `"${bind.$bind}" is not a value the ${formatter.kind} formatter "${name}" can show.`, where, formatter.kind === 'list' ? 'Show a list with a list formatter, and a single value with a number, money or other formatter.' : `Bind "${name}" to a ${formatter.kind === 'relative-time' || formatter.kind === 'date' ? 'time, as text or a number' : 'number'}.`));
  }
  return { type: 'string' };
}

/** The names of the formatters some bind in the definition shows a value with. */
export function formattersUsed(definition: Definition): Set<string> {
  const used = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) for (const item of value) walk(item);
    else if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      if (typeof record['$bind'] === 'string' && typeof record['as'] === 'string') used.add(record['as']);
      for (const inner of Object.values(record)) walk(inner);
    }
  };
  for (const card of Object.values(definition.entries)) walk(card);
  return used;
}

/**
 * The shared words of formatters: the missing word when any value is formatted, each ordinal formatter's word, and which of
 * them must be there because a bind uses the formatter.
 */
export function wordsFormattersNeed(definition: Definition): { readonly plain: Set<string>; readonly ordinal: Map<string, string>; readonly needed: Set<string> } {
  const plain = new Set<string>();
  const ordinal = new Map<string, string>();
  // What must be in the words: the missing word and the ordinal words of formatters a bind uses. A release's formatters that a
  // site never uses need nothing from its words.
  const needed = new Set<string>();
  const used = formattersUsed(definition);
  if (used.size > 0) {
    plain.add(MISSING_WORD);
    needed.add(MISSING_WORD);
  }
  for (const [name, formatter] of Object.entries(definition.formatters ?? {})) {
    // The words a time is written with before and after noon.
    for (const half of [formatter.am, formatter.pm]) {
      if (typeof half !== 'string' || half === '') continue;
      plain.add(half);
      if (used.has(name)) needed.add(half);
    }
    if ((formatter.kind !== 'ordinal' && formatter.kind !== 'date') || typeof formatter.word !== 'string' || formatter.word === '') continue;
    // A quarter's word is one text with blanks, not the forms of an ordinal (0249).
    if (formatter.shows === 'quarter') {
      plain.add(formatter.word);
      if (used.has(name)) needed.add(formatter.word);
      continue;
    }
    if (!ordinal.has(formatter.word)) ordinal.set(formatter.word, name);
    if (used.has(name)) needed.add(formatter.word);
  }
  return { plain, ordinal, needed };
}

/** The blank whose number picks a word's form: `count` when the word ref fills one, or else its only blank. With more, IR209 asks for `count`. */
export function formPickerOf(values: Readonly<Record<string, unknown>>): string | undefined {
  if (Object.hasOwn(values, 'count')) return 'count';
  const names = Object.keys(values);
  return names.length === 1 ? names[0] : undefined;
}

/** True when a value is shown as a place in an order, by an ordinal formatter. */
export function shownAsPlace(definition: Definition, value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const name = (value as { as?: unknown }).as;
  return typeof name === 'string' && ownValue(definition.formatters, name)?.kind === 'ordinal';
}

/**
 * Words whose form is picked by a place in an order, not a count (0067): a word with forms whose picking blank is shown by an
 * ordinal formatter, such as { "#race.place": { "count": "@runner.place as ordinal" } }. Their forms follow the ordinal rules.
 */
export function wordsPickedByPlace(definition: Definition): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) for (const item of value) walk(item);
    else if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      const values = record['values'];
      if (typeof record['$word'] === 'string' && record['select'] === undefined && typeof values === 'object' && values !== null) {
        const pick = formPickerOf(values as Record<string, unknown>);
        if (pick !== undefined && shownAsPlace(definition, ownValue(values as Record<string, unknown>, pick))) found.add(record['$word']);
      }
      for (const inner of Object.values(record)) walk(inner);
    }
  };
  for (const card of Object.values(definition.entries)) walk(card);
  return found;
}
