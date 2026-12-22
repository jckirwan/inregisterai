/**
 * A site's own helper (0084): named steps, each one of the product's operations, and never code. The one runner every
 * platform's web code and the door share, and the limits both hold a card to before it runs.
 *
 * A step reads the value, the args and the steps above it, and nothing else. There is no loop, and a helper that reaches
 * itself is refused, so every run ends.
 */
import { ownValue } from './own.ts';
import type { Bind, Helper, ShippedHelper } from './types.ts';

type Cards = Readonly<Record<string, Helper>>;

/** What one card may be. Set from what they cost (measured in 0084), and wide of anything a page needs. */
export const HELPER_LIMITS = {
  /** Steps in one helper. */
  steps: 16,
  /** Operations once every helper inside is written out. */
  written: 64,
  /** Times an answer may hold the value, one arg, or what is typed in the card. */
  holds: 16,
  /** Worked cases. */
  cases: 50,
  /** Characters of one card, as JSON, with its cases. */
  characters: 8_192,
  /** A site's own helpers in one definition. */
  helpers: 100,
} as const;

/**
 * What an operation's answer can hold of what it is handed. `none`: only a small value of its own. `value`: the value, or
 * parts of it, once. `either`: one of the parts named. `all`: every part named together, so it can grow. The number is how
 * often it may repeat one. An operation not listed here is taken to put everything together, twice.
 */
const HOLDS: Readonly<Record<ShippedHelper, { readonly how: 'none' | 'value' | 'either' | 'all'; readonly of?: readonly string[]; readonly times?: number }>> = {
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
  'page-step': { how: 'none' },
  // At most seven links at once, each starting with `to`.
  'page-window': { how: 'all', of: ['to'], times: 7 },
  'picture-file': { how: 'none' },
  'place-of': { how: 'none' },
  plus: { how: 'none' },
  'read-number': { how: 'none' },
  sorted: { how: 'value' },
  taken: { how: 'value' },
  toggled: { how: 'all', of: ['value', 'item'] },
  'tone-for': { how: 'none' },
  total: { how: 'none' },
  values: { how: 'value' },
  where: { how: 'value' },
  'with-field': { how: 'all', of: ['value', 'key', 'to'] },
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

/** What is wrong with a card before it may run: it reaches itself, or it is over a limit. */
export type StepsProblem = { readonly kind: 'circle'; readonly through: readonly string[] } | { readonly kind: 'steps' | 'written' | 'holds'; readonly is: number; readonly most: number; readonly what?: string };

interface Measured {
  readonly written: number;
  readonly held: Held;
}

class Over extends Error {
  readonly problem: StepsProblem;
  constructor(problem: StepsProblem) {
    super('over');
    this.problem = problem;
  }
}

/** Whether what a site's helper gives can hold words typed in its card, which no language could change. */
export function givesTypedWords(name: string, cards: Cards): boolean {
  return stepsProblem(name, cards) === undefined && measure(name, cards, [], new Map()).held.has('words');
}

function measure(name: string, cards: Cards, through: readonly string[], done: Map<string, Measured>): Measured {
  const known = done.get(name);
  if (known !== undefined) return known;
  if (through.includes(name)) throw new Over({ kind: 'circle', through: [...through.slice(through.indexOf(name)), name] });
  const card = ownValue(cards, name);
  const steps = Object.entries(card?.steps ?? {});
  if (steps.length > HELPER_LIMITS.steps) throw new Over({ kind: 'steps', is: steps.length, most: HELPER_LIMITS.steps });
  const path = [...through, name];
  const frame = new Map<string, Held>();
  let written = 0;

  const heldBy = (value: unknown): Held => {
    if (Array.isArray(value)) return together(value.map(heldBy));
    if (typeof value !== 'object' || value === null) return new Map([[typeof value === 'string' && /\p{L}/u.test(value) ? 'words' : 'typed', 1]]);
    if (!isStepBind(value)) return together(Object.values(value).map(heldBy));
    const [head = '', part = ''] = value.$bind.split('.');
    const base: Held = head === 'steps' ? (frame.get(part) ?? NOTHING) : new Map([[head === 'args' ? `args.${part}` : head, 1]]);
    if (value.via === undefined) return base;
    const args = new Map(Object.entries(value.args ?? {}).map(([arg, given]): [string, Held] => [arg, heldBy(given)]));
    const operation = ownValue(HOLDS as Readonly<Record<string, (typeof HOLDS)[ShippedHelper]>>, value.via);
    let held: Held;
    if (operation !== undefined) {
      written += 1;
      const parts = (operation.of ?? []).map(one => (one === 'value' ? base : (args.get(one) ?? NOTHING)));
      held = operation.how === 'none' ? NOTHING : operation.how === 'value' ? base : operation.how === 'either' ? either(parts) : together(parts, operation.times);
    } else if (ownValue(cards, value.via)?.steps !== undefined) {
      const inner = measure(value.via, cards, path, done);
      written += inner.written;
      held = together([...inner.held].map(([what, count]) => together([what === 'value' ? base : what === 'typed' || what === 'words' ? new Map([[what, 1]]) : (args.get(what.slice('args.'.length)) ?? NOTHING)], count)));
    } else {
      written += 1;
      held = together([base, ...args.values()], 2);
    }
    if (written > HELPER_LIMITS.written) throw new Over({ kind: 'written', is: written, most: HELPER_LIMITS.written });
    for (const [what, count] of held) if (count > HELPER_LIMITS.holds) throw new Over({ kind: 'holds', is: count, most: HELPER_LIMITS.holds, what });
    return held;
  };

  for (const [step, bind] of steps) frame.set(step, heldBy(bind));
  const result = { written, held: heldBy(card?.gives) };
  for (const [what, count] of result.held) if (count > HELPER_LIMITS.holds) throw new Over({ kind: 'holds', is: count, most: HELPER_LIMITS.holds, what });
  done.set(name, result);
  return result;
}

/** What was found for each set of cards, so a helper over every row of a list is held to its limits once. */
const found = new WeakMap<Cards, Map<string, StepsProblem | undefined>>();

/** Whether a site's helper may run, worked out from the cards alone: the same at the door, on a server and in a browser. */
export function stepsProblem(name: string, cards: Cards): StepsProblem | undefined {
  let known = found.get(cards);
  if (known === undefined) found.set(cards, (known = new Map()));
  if (!known.has(name)) known.set(name, workOut(name, cards));
  return known.get(name);
}

function workOut(name: string, cards: Cards): StepsProblem | undefined {
  try {
    measure(name, cards, [], new Map());
    return undefined;
  } catch (problem) {
    if (problem instanceof Over) return problem.problem;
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

/**
 * Runs a site's helper. Throws when it is over a limit, or an operation does: the caller says so and gives nothing.
 * A value that is not the kind the card says it gives is nothing too, so a backend's odd answer goes no further.
 */
export function runSteps(name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string, cards: Cards, operate: Operate): unknown {
  const problem = stepsProblem(name, cards);
  if (problem !== undefined) throw new Error(problem.kind === 'circle' ? 'it reaches itself' : 'it is over a limit');
  return run(name, value, args, language, cards, operate);
}

function run(name: string, value: unknown, args: Readonly<Record<string, unknown>>, language: string, cards: Cards, operate: Operate): unknown {
  const card = ownValue(cards, name);
  const steps = new Map<string, unknown>();
  const read = (path: string): unknown => {
    const [head = '', ...rest] = path.split('.');
    let found: unknown = head === 'value' ? value : head === 'args' ? args : head === 'steps' ? steps.get(rest.shift() ?? '') : undefined;
    for (const part of rest) {
      if (Array.isArray(found)) found = part === 'length' ? found.length : found[Number(part)];
      else found = typeof found === 'object' && found !== null ? ownValue(found as Readonly<Record<string, unknown>>, part) : undefined;
    }
    return found;
  };
  const work = (written: unknown): unknown => {
    if (Array.isArray(written)) return written.map(work);
    if (typeof written !== 'object' || written === null) return written;
    if (!isStepBind(written)) return Object.fromEntries(Object.entries(written).map(([key, one]) => [key, work(one)]));
    const from = read(written.$bind);
    if (written.via === undefined) return from;
    const handed = Object.fromEntries(Object.entries(written.args ?? {}).map(([arg, given]) => [arg, work(given)]));
    return ownValue(cards, written.via)?.steps === undefined ? operate(written.via, from, handed, language) : run(written.via, from, handed, language, cards, operate);
  };
  for (const [step, bind] of Object.entries(card?.steps ?? {})) steps.set(step, work(bind));
  const gave = work(card?.gives);
  return card !== undefined && isKind(gave, card.returns) ? gave : null;
}
