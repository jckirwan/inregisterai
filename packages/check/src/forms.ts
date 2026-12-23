/**
 * The parts of a card that everything else reads without asking: what it is for, its other names, what it is made of.
 *
 * IR184 one of these is missing, or is not the kind of value it must be. A card of any kind, whoever wrote it. `find` reads every
 *       purpose, so one card without its own would stop it for everyone. A card nothing could read is left out of the rest of
 *       the check, which goes on for every other card.
 */
import { SHIPPED_HELPERS } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';

type Loose = Readonly<Record<string, unknown>>;
const isGroup = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';
const optional = (fits: (value: unknown) => boolean) => (value: unknown): boolean => value === undefined || fits(value);

/** One part of a card: whether a value fits, what it must be, and whether the rest of the check can go on without it. */
interface Part {
  readonly fits: (value: unknown, card: Loose) => boolean;
  readonly is: string;
  readonly stops?: true;
}
const PURPOSE: Part = { fits: isText, is: 'one plain sentence that says what it is for' };
const ALIASES: Part = { fits: optional(value => Array.isArray(value) && value.every(isText)), is: 'a list of other names, such as ["callout"]', stops: true };
const SHAPE: Part = { fits: optional(isGroup), is: 'a shape, such as "number" or { "few": "integer" }', stops: true };

const PARTS = {
  entries: { purpose: PURPOSE, aliases: ALIASES, composition: { fits: (value, card) => (card['kind'] === 'composition' ? Array.isArray(value) : optional(Array.isArray)(value)), is: 'a list of placed blocks', stops: true } },
  // A behaviour with no purpose is IR150.
  behaviours: { aliases: ALIASES },
  variants: { purpose: PURPOSE },
  helpers: { purpose: PURPOSE, value: SHAPE, takes: SHAPE, returns: { ...SHAPE, fits: isGroup }, cases: { fits: optional(value => Array.isArray(value) && value.every(isGroup)), is: 'a list of { "value", "args", "gives" }', stops: true } },
  calls: { backend: { fits: value => isGroup(value) && ((isText(value['method']) && isText(value['path'])) || (typeof value['reads'] === 'boolean' && value['method'] === undefined && value['path'] === undefined)), is: '{ "method": "GET", "path": "/plans" }, or { "api": "shop", "reads": true } for a call the site sends with a connector', stops: true } },
} as const satisfies Record<string, Readonly<Record<string, Part>>>;

/** What is wrong with the form of the cards, and the definition without the ones the other rules could not read. */
export function checkForms(definition: Definition): { readonly problems: Problem[]; readonly readable: Definition } {
  const problems: Problem[] = [];
  const sound = <T>(kind: keyof typeof PARTS, cards: Readonly<Record<string, T>>, place: (name: string, card: Loose) => string): Readonly<Record<string, T>> => {
    const left = new Set<string>();
    for (const [name, given] of Object.entries(cards)) {
      // The product's own helpers are held to its cards, word for word (IR319).
      if (kind === 'helpers' && SHIPPED_HELPERS.includes(name)) continue;
      const card: Loose = isGroup(given) ? given : {};
      for (const [part, rule] of Object.entries(PARTS[kind]) as [string, Part][]) {
        const value = Object.hasOwn(card, part) ? card[part] : undefined;
        if (rule.fits(value, card)) continue;
        problems.push(error('IR184', value === undefined ? `"${name}" has no "${part}".` : `The "${part}" of "${name}" is not something it can be.`, `${place(name, card)}: ${part}`, `Give "${part}" as ${rule.is}.`));
        if (rule.stops === true) left.add(name);
      }
    }
    return left.size === 0 ? cards : Object.fromEntries(Object.entries(cards).filter(([name]) => !left.has(name)));
  };
  const file = (fallback: string) => (_name: string, card: Loose): string => (typeof card['file'] === 'string' ? card['file'] : fallback);
  const entries = sound('entries', definition.entries, file('(a card)'));
  const behaviours = sound('behaviours', definition.behaviours ?? {}, file('(a behaviour)'));
  sound('variants', definition.variants ?? {}, file('(a variant set)'));
  const helpers = sound('helpers', definition.helpers, name => `helpers.json: ${name}`);
  const calls = sound('calls', definition.contract.calls, name => `contract/calls.json: ${name}`);
  if (problems.length === 0) return { problems, readable: definition };
  return { problems, readable: { ...definition, entries, ...(definition.behaviours === undefined ? {} : { behaviours }), helpers, contract: { ...definition.contract, calls } } };
}
