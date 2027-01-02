/**
 * A site's own helper (0084): named steps, each one of the product's operations, and never code. The one runner every
 * platform's web code and the door share, and the limits both hold a card to before it runs.
 *
 * A step reads the value, the args and the steps above it, and nothing else. There is no loop, and a helper that reaches
 * itself is refused, so every run ends.
 */
import { ownValue } from './own.ts';
import type { Bind, Helper, ShippedHelper } from './types.ts';

/** Worked cases and a purpose are for the check and for readers. A page is handed neither (0143). */
type Card = Omit<Helper, 'purpose' | 'cases'>;
type Cards = Readonly<Record<string, Card>>;

/**
 * What one card may be. A helper is for a tone, a label or a count, so these are small: the largest bind in this repository
 * is four operations, three deep (0084). A real calculation is a call to a backend.
 */
export const HELPER_LIMITS = {
  /** Steps in one helper. */
  steps: 6,
  /** Operations once the helpers inside are written out. */
  written: 12,
  /** Helpers of the site's own inside each other: one may use another, which uses only the product's. */
  inside: 1,
  /** Times an answer may hold the value, one arg, or what is typed in the card. */
  holds: 4,
  /** Worked cases. */
  cases: 12,
  /** Characters of one card, as JSON, with its cases. */
  characters: 4_096,
  /** A site's own helpers in one definition. */
  helpers: 50,
  /** Work the cases of one helper may do, counted as a page's is (`packages/web/src/work.ts`). */
  work: 20_000,
} as const;

/** What one bind on a page may be, with every helper of the site's own inside it written out. */
export const BIND_LIMITS = { written: 24, holds: 16 } as const;

/**
 * What an operation's answer can hold of what it is handed. `none`: only a small value of its own. `value`: the value, or
 * parts of it, once. `either`: one of the parts named. `all`: every part named together, so it can grow. The number is how
 * often it may repeat one. An operation not listed here is taken to put everything together, twice.
 */
export const HOLDS: Readonly<Record<ShippedHelper, { readonly how: 'none' | 'value' | 'either' | 'all'; readonly of?: readonly string[]; readonly times?: number }>> = {
  added: { how: 'all', of: ['value', 'with'] },
  at: { how: 'value' },
  compare: { how: 'none' },
  count: { how: 'none' },
  // One reason out of the days it is handed.
  'day-refusal': { how: 'all', of: ['in'] },
  dropped: { how: 'value' },
  equals: { how: 'none' },
  'grid-pages': { how: 'none' },
  'grid-rows': { how: 'value' },
  // Every item once, and each group's name, read from a field of its items.
  grouped: { how: 'all', of: ['value'], times: 2 },
  holds: { how: 'none' },
  'holds-all': { how: 'none' },
  'holds-part': { how: 'none' },
  join: { how: 'all', of: ['value', 'with', 'then', 'last'] },
  kept: { how: 'value' },
  keys: { how: 'value' },
  match: { how: 'either', of: ['then', 'else'] },
  moved: { how: 'value' },
  not: { how: 'none' },
  or: { how: 'either', of: ['value', 'else'] },
  ordered: { how: 'value' },
  'page-range': { how: 'none' },
  'page-step': { how: 'none' },
  // At most seven links at once, each starting with `to`. The part `all` writes up to 500 (`timesOf`).
  'page-window': { how: 'all', of: ['to'], times: 7 },
  'picture-file': { how: 'none' },
  'place-of': { how: 'none' },
  plus: { how: 'none' },
  'read-number': { how: 'none' },
  sorted: { how: 'value' },
  taken: { how: 'value' },
  // Both texts, once as the lines' words and once as their parts.
  'text-changes': { how: 'all', of: ['value', 'with'], times: 3 },
  toggled: { how: 'all', of: ['value', 'item'] },
  'tone-for': { how: 'none' },
  total: { how: 'none' },
  values: { how: 'value' },
  where: { how: 'value' },
  'with-field': { how: 'all', of: ['value', 'key', 'to'] },
  // The sums and dates of 0178 give a number, a yes or no, a day, or a few weeks of days of their own.
  times: { how: 'none' },
  divided: { how: 'none' },
  average: { how: 'none' },
  least: { how: 'none' },
  most: { how: 'none' },
  'date-add': { how: 'none' },
  'date-test': { how: 'none' },
  'date-part': { how: 'none' },
  'time-out': { how: 'none' },
  'date-days': { how: 'none' },
  // The operations of 0218. Each item once, with a copy of the field that labels it; a group's name is cut in keys.
  'grouped-levels': { how: 'all', of: ['value'], times: 3 },
  // Each column's names once as words and once in a run.
  'column-groups': { how: 'all', of: ['value'], times: 2 },
  // Each record's names once in the keys and the rows, and again in each column's names (0252).
  pivot: { how: 'all', of: ['value', 'values'], times: 1000 },
  'first-unread': { how: 'value' },
  // The operations of 0211.
  appended: { how: 'all', of: ['value', 'item'] },
  // The first item with the key takes the fields.
  changed: { how: 'all', of: ['value', 'with'] },
  // A new field on each item is a number under a name of at most 64 letters.
  computed: { how: 'value' },
  // One event that lasts or repeats is listed for each day, up to the most items it makes.
  'by-day': { how: 'all', of: ['value'], times: 1000 },
  // One item's key is on each of its cells.
  'share-cells': { how: 'all', of: ['value'], times: 1000 },
  'date-at': { how: 'none' },
  'date-gap': { how: 'none' },
  now: { how: 'none' },
  // Each item once, and one field of the one after it.
  numbered: { how: 'all', of: ['value'], times: 2 },
  'number-run': { how: 'none' },
  'text-direction': { how: 'none' },
};

/** How often an answer may hold each thing: `value`, `args.<name>`, `words` typed in the card, and anything else `typed` there. */
type Held = ReadonlyMap<string, number>;

const NOTHING: Held = new Map();

function together(parts: readonly Held[], times = 1): Held {
  const out = new Map<string, number>();
  for (const part of parts) for (const [name, count] of part) out.set(name, (out.get(name) ?? 0) + count * times);
  return out;
}

function either(parts: readonly Held[]): Held {
  const out = new Map<string, number>();
  for (const part of parts) for (const [name, count] of part) out.set(name, Math.max(out.get(name) ?? 0, count));
  return out;
}

export function isStepBind(value: unknown): value is Bind {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && typeof (value as { $bind?: unknown }).$bind === 'string';
}

/** What is wrong with a card, or a bind, before it may run: it reaches itself, or it is over a limit. */
export type StepsProblem =
  | { readonly kind: 'circle'; readonly through: readonly string[] }
  | { readonly kind: 'steps' | 'written' | 'inside' | 'holds'; readonly is: number; readonly most: number; readonly what?: string };

interface Measured {
  readonly written: number;
  /** How many of the site's own helpers are inside each other below this one. */
  readonly inside: number;
  readonly held: Held;
  readonly problem?: StepsProblem;
}

class Over extends Error {
  readonly problem: StepsProblem;
  constructor(problem: StepsProblem) {
    super('over');
    this.problem = problem;
  }
}

/** How often an operation may repeat what it is handed. A `part` from a value may be `all`. */
function timesOf(name: string, args: Readonly<Record<string, unknown>> | undefined, times: number | undefined): number | undefined {
  const part = args?.['part'];
  return name === 'page-window' && (part === 'all' || isStepBind(part)) ? 500 : times;
}

/** Every arg at once: a bare `@args`. */
const ALL_ARGS = 'args.*';
const stepsOf = (card: Card | undefined): [string, unknown][] => (typeof card?.steps === 'object' && card.steps !== null ? Object.entries(card.steps) : []);
/** A site's own helper by its name. A shipped name is always the product's, whatever a card says. */
const ownCard = (name: string, cards: Cards): Card | undefined => (Object.hasOwn(HOLDS, name) ? undefined : ownValue(cards, name)?.steps === undefined ? undefined : ownValue(cards, name));

/**
 * Each value typed in a card is counted on its own, as `words:` or `typed:` and a number. Two that differ are both within the
 * card's size, so they are no growth. The same one held twice is.
 */
let typedSites = 0;
const isTyped = (what: string): boolean => /^(?:words|typed):/.test(what);

/** What a value as written can hold, adding up the operations in it. `read` says what a path holds. */
function holdings(value: unknown, read: (path: string) => Held, limits: { readonly written: number; readonly holds: number }, inner: (name: string) => Measured): Measured {
  let written = 0;
  let inside = 0;
  const heldBy = (one: unknown): Held => {
    const held = put(one);
    for (const [what, count] of held) if (count > limits.holds) throw new Over({ kind: 'holds', is: count, most: limits.holds, what: isTyped(what) ? what.slice(0, what.indexOf(':')) : what });
    return held;
  };
  const put = (one: unknown): Held => {
    if (Array.isArray(one)) return together(one.map(heldBy));
    if (typeof one !== 'object' || one === null) return new Map([[`${typeof one === 'string' && /\p{L}/u.test(one) ? 'words' : 'typed'}:${(typedSites += 1)}`, 1]]);
    if (!isStepBind(one)) return together(Object.values(one).map(heldBy));
    const base = read(one.$bind);
    if (typeof one.via !== 'string') return base;
    const args = new Map(Object.entries(one.args ?? {}).map(([arg, given]): [string, Held] => [arg, heldBy(given)]));
    const operation = ownValue(HOLDS as Readonly<Record<string, (typeof HOLDS)[ShippedHelper]>>, one.via);
    let held: Held;
    if (operation !== undefined) {
      written += 1;
      const parts = (operation.of ?? []).map(name => (name === 'value' ? base : (args.get(name) ?? NOTHING)));
      held = operation.how === 'none' ? NOTHING : operation.how === 'value' ? base : operation.how === 'either' ? either(parts) : together(parts, timesOf(one.via, one.args, operation.times));
    } else {
      const within = inner(one.via);
      if (within.problem !== undefined) throw new Over(within.problem);
      written += within.written;
      inside = Math.max(inside, within.inside);
      const every = together([...args.values()]);
      // An arg the helper reads that is not handed over holds nothing. Anything not known to the measure holds everything.
      const of = (what: string): Held => (what === 'value' ? base : isTyped(what) ? new Map([[what, 1]]) : what === ALL_ARGS ? every : what.startsWith('args.') ? (args.get(what.slice('args.'.length)) ?? NOTHING) : together([base, every]));
      held = together([...within.held].map(([what, count]) => together([of(what)], count)));
    }
    if (written > limits.written) throw new Over({ kind: 'written', is: written, most: limits.written });
    return held;
  };
  return { held: heldBy(value), written, inside };
}

/** What was found for each set of cards, each helper once, however many use it and however often a page asks. */
const measured = new WeakMap<Cards, Map<string, Measured>>();

function measure(name: string, cards: Cards, through: readonly string[] = []): Measured {
  let known = measured.get(cards);
  if (known === undefined) measured.set(cards, (known = new Map()));
  const before = known.get(name);
  if (before !== undefined) return before;
  const card = ownCard(name, cards);
  // Not a helper of the site's own, and not one of the product's: nothing is known of it, so it holds what it is handed, twice.
  if (card === undefined) return { written: 1, inside: 0, held: new Map([['value', 2], [ALL_ARGS, 2]]) };
  const path = [...through, name];
  let made: Measured;
  try {
    if (through.includes(name)) throw new Over({ kind: 'circle', through: [...through.slice(through.indexOf(name)), name] });
    // Far enough to find a circle and say it, and no further.
    if (through.length > HELPER_LIMITS.helpers) throw new Over({ kind: 'inside', is: through.length, most: HELPER_LIMITS.inside });
    const steps = stepsOf(card);
    if (steps.length > HELPER_LIMITS.steps) throw new Over({ kind: 'steps', is: steps.length, most: HELPER_LIMITS.steps });
    const frame = new Map<string, Held>();
    const read = (at: string): Held => {
      const [head = '', part = ''] = at.split('.');
      if (head === 'steps') return part === '' ? together([...frame.values()]) : (frame.get(part) ?? NOTHING);
      return new Map([[head === 'args' ? (part === '' ? ALL_ARGS : `args.${part}`) : head, 1]]);
    };
    let written = 0;
    let inside = 0;
    const add = (value: unknown): Held => {
      const one = holdings(value, read, HELPER_LIMITS, inner => (ownCard(inner, cards) === undefined ? measure(inner, cards) : deeper(measure(inner, cards, path))));
      written += one.written;
      inside = Math.max(inside, one.inside);
      if (written > HELPER_LIMITS.written) throw new Over({ kind: 'written', is: written, most: HELPER_LIMITS.written });
      if (inside > HELPER_LIMITS.inside) throw new Over({ kind: 'inside', is: inside, most: HELPER_LIMITS.inside });
      return one.held;
    };
    for (const [step, bind] of steps) frame.set(step, add(bind));
    made = { held: add(card.gives), written, inside };
  } catch (problem) {
    if (!(problem instanceof Over)) throw problem;
    made = { written: 0, inside: 0, held: NOTHING, problem: problem.problem };
    // A circle is said by each helper in it, starting from itself, so what one found on the way is not kept for the others.
    if (problem.problem.kind === 'circle' && through.length > 0) return made;
  }
  known.set(name, made);
  return made;
}

const deeper = (one: Measured): Measured => (one.problem === undefined ? { ...one, inside: one.inside + 1 } : one);

/** Whether a site's helper may run, worked out from the cards alone: the same at the door, on a server and in a browser. */
export const stepsProblem = (name: string, cards: Cards): StepsProblem | undefined => measure(name, cards).problem;

/** Whether what a site's helper gives can hold words typed in its card, which no language could change. */
export function givesTypedWords(name: string, cards: Cards): boolean {
  const found = measure(name, cards);
  return found.problem === undefined && ownCard(name, cards) !== undefined && [...found.held.keys()].some(what => what.startsWith('words:'));
}

/**
 * Whether one bind on a page is too much, with the helpers inside it, and those inside its args, written out. A card within its
 * limits can still be nested in itself where it is used, and each nesting multiplies. `undefined` too for a bind with none of
 * the site's own helpers: what it can hold is only what is written there.
 */
export function bindProblem(bind: unknown, cards: Cards): StepsProblem | undefined {
  let own = false;
  try {
    holdings(bind, path => new Map([[path, 1]]), BIND_LIMITS, name => {
      const found = measure(name, cards);
      // A card that is refused is said once, at its own place.
      if (found.problem !== undefined) return { written: 1, inside: 0, held: NOTHING };
      if (ownCard(name, cards) !== undefined) own = true;
      return found;
    });
    return undefined;
  } catch (problem) {
    if (problem instanceof Over) return own ? problem.problem : undefined;
    throw problem;
  }
}

/** Whether an answer is the kind of value the card says it gives. Only the outside is looked at: the door proved the rest. */
function isKind(value: unknown, returns: Helper['returns']): boolean {
  if (returns.enum !== undefined) return returns.enum.includes(value as string);
  switch (returns.type) {
    case 'array':
      return Array.isArray(value);
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'integer':
      return Number.isInteger(value);
    case undefined:
      return true;
    default:
      return typeof value === returns.type;
  }
}

/** Runs one of the product's operations. Each platform hands in its own. */
export type Operate = (name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string) => unknown;

/** A card the runner will not run. Its message names no value. */
export class StepsRefused extends Error {}

/**
 * Runs a site's helper. Throws when it is over a limit, or an operation does: the caller says so and gives nothing.
 * A value that is not the kind the card says it gives is nothing too, so a backend's odd answer goes no further.
 * `spend` is told of each value written in the card as it is worked out, for the platform to count.
 */
export function runSteps(name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string, cards: Cards, operate: Operate, spend: (work: number) => void = () => undefined): unknown {
  const problem = stepsProblem(name, cards);
  if (problem !== undefined) throw new StepsRefused(problem.kind === 'circle' ? 'it reaches itself' : 'it is over a limit');
  const run = (own: string, value: unknown, args: Readonly<Record<string, unknown>>): unknown => {
    const card = ownCard(own, cards);
    const steps: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const from = (path: string): unknown => {
      const [head = '', ...rest] = path.split('.');
      let found: unknown = head === 'value' ? value : head === 'args' ? args : head === 'steps' ? steps : undefined;
      for (const part of rest) {
        if (Array.isArray(found)) found = part === 'length' ? found.length : found[Number(part)];
        else found = typeof found === 'object' && found !== null ? ownValue(found as Readonly<Record<string, unknown>>, part) : undefined;
      }
      return found;
    };
    const work = (written: unknown): unknown => {
      spend(1);
      if (Array.isArray(written)) return written.map(work);
      if (typeof written !== 'object' || written === null) return written;
      if (!isStepBind(written)) return Object.fromEntries(Object.entries(written).map(([key, one]) => [key, work(one)]));
      const found = from(written.$bind);
      if (written.via === undefined) return found;
      const handed = Object.fromEntries(Object.entries(written.args ?? {}).map(([arg, given]) => [arg, work(given)]));
      return ownCard(written.via, cards) === undefined ? operate(written.via, found, handed, language) : run(written.via, found, handed);
    };
    for (const [step, bind] of stepsOf(card)) steps[step] = work(bind);
    const gave = work(card?.gives);
    return card !== undefined && isKind(gave, card.returns) ? gave : null;
  };
  return run(name, value, args);
}
