/**
 * What `get` gives for a name that is no block, page or variant set: a behaviour, a formatter, a name left out on purpose,
 * a brand, a scale, an API or a map.
 * `find` names them, so a tool must be able to read them, with one use of each.
 */
import { shortenCard, shortenValue } from '@inregister/definition';
import type { BehaviourCard, Definition, WrittenCard } from '@inregister/definition';
import { kindsNamed } from './door-kinds.ts';
import type { Recipe } from './recipes.ts';
import type { Got } from './registry.ts';

type Json = Got['card'];
type Body = Record<string, unknown>;

const isBody = (value: unknown): value is Body => typeof value === 'object' && value !== null && !Array.isArray(value);
const own = <T>(record: Readonly<Record<string, T>> | undefined, name: string): T | undefined => (record !== undefined && Object.hasOwn(record, name) ? record[name] : undefined);

/** The first atom in a written card that has the behaviour, with its behaviours and what answers their events, and nothing else. */
function useIn(written: unknown, name: string): Json | undefined {
  if (Array.isArray(written)) {
    for (const one of written) {
      const use = useIn(one, name);
      if (use !== undefined) return use;
    }
    return undefined;
  }
  if (!isBody(written)) return undefined;
  for (const [atom, body] of Object.entries(written)) {
    if (isBody(body) && Array.isArray(body['behaviours']) && body['behaviours'].some(one => one === name || (isBody(one) && Object.hasOwn(one, name)))) {
      return { [atom]: Object.fromEntries(Object.entries(body).filter(([key]) => key === 'handle' || key === 'behaviours' || key.startsWith('on '))) } as Json;
    }
    const use = useIn(body, name);
    if (use !== undefined) return use;
  }
  return undefined;
}

/** One use of a behaviour: a real one from this registry or a recipe, or, for one nothing uses yet, one made from what it reads. */
function useOf(definition: Definition, recipes: readonly Recipe[], card: BehaviourCard): Json {
  for (const entry of Object.values(definition.entries)) {
    // The card is written short first, only where it can matter: a page is large.
    if (entry.composition === undefined || !JSON.stringify(entry.composition).includes(`"${card.name}"`)) continue;
    const use = useIn((shortenCard(entry as unknown as WrittenCard, definition.entries) as Body)['composition'], card.name);
    if (use !== undefined) return use;
  }
  for (const recipe of recipes) {
    const use = useIn([recipe.card['composition'], ...recipe.parts.map(part => part['composition'])], card.name);
    if (use !== undefined) return use;
  }
  const atom = Object.values(definition.entries).find(entry => 'control' in entry && card.attachesTo?.includes(String(entry.control)))?.name ?? 'stack';
  const reads = Object.fromEntries(Object.entries(card.reads).map(([read, { type, enum: values }]) => [read, values?.[0] ?? `@${type === 'handle' || type === 'parts' ? 'handle' : 'props'}.${read}`]));
  return { [atom]: { behaviours: [Object.keys(reads).length === 0 ? card.name : { [card.name]: reads }] } } as Json;
}

/** Everything of these kinds with this name. */
export function partsNamed(definition: Definition, recipes: readonly Recipe[], name: string): Got[] {
  const parts: Got[] = [];
  const behaviour = own(definition.behaviours, name);
  if (behaviour !== undefined) {
    const { file, ...card } = behaviour;
    const note = `A behaviour: attach it to an atom in a composition, in its "behaviours" list. "reads" is what a use hands it, "raises" the events the atom then answers with "on <event>", and "needs" what must be beside it.\nOne use: ${JSON.stringify(useOf(definition, recipes, behaviour))}`;
    parts.push({ name, file, locked: definition.locked.includes(name), card: card as unknown as Json, note });
  }
  const formatter = own(definition.formatters, name);
  if (formatter !== undefined) {
    const args = formatter.cases[0]?.args;
    const use = shortenValue({ $bind: 'item.value', as: name, ...(args === undefined ? {} : { args }) });
    parts.push({ name, file: `formatters.json: ${name}`, locked: false, card: formatter as unknown as Json, note: `A formatter: it shows a value as words in the page's language and region.\nOne use: ${JSON.stringify({ text: { text: use } })}` });
  }
  const left = definition.leftOut.find(item => item.name === name);
  if (left !== undefined) parts.push({ name, file: 'left-out.json', locked: false, card: left as unknown as Json, note: 'This is left out on purpose, so there is no such block. "instead" says what to do, and "use" what to build it from.' });
  parts.push(...kindsNamed(definition, name));
  return parts;
}

/** One of these as `get` says it. `card` is its text. */
export const formatPart = (got: Got, card: string): string => `${got.name} (${got.file})${got.locked ? ', from the released library: it can be used, not changed' : ''}\n${got.note ?? ''}\n${card.trimEnd()}`;
