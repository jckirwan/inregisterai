/**
 * The paged list sample (issue 366): the sample definition with the `paged-list` recipe registered as a site registers it,
 * its cards and its wiring, as `recipes/paged-list/recipe.json` gives them.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '../../definition/src/index.ts';
import type { Definition } from '../../definition/src/index.ts';
import { applyOverlay } from '../../check/src/index.ts';
import type { Overlay } from '../../check/src/index.ts';

export const ROOT = join(import.meta.dir, '..', '..', '..');
const read = <T>(...path: string[]): T => JSON.parse(readFileSync(join(ROOT, ...path), 'utf8')) as T;

type Card = NonNullable<Overlay['entries']>[number];
export interface Wiring {
  readonly owners: NonNullable<Overlay['owners']>;
  readonly calls: Readonly<Record<string, unknown>>;
  readonly cards: readonly Card[];
  readonly content: NonNullable<Overlay['content']>;
  readonly words: NonNullable<Overlay['words']>;
}

export const recipeFile = read<{ readonly uses: readonly string[]; readonly wiring: Wiring }>('recipes', 'paged-list', 'recipe.json');

/** A card from whichever recipe holds it. */
export function recipeCard(name: string): Card {
  const recipe = readdirSync(join(ROOT, 'recipes')).find(folder => readdirSync(join(ROOT, 'recipes', folder)).includes('blocks') && readdirSync(join(ROOT, 'recipes', folder, 'blocks')).includes(`${name}.json`));
  if (recipe === undefined) throw new Error(`No recipe holds "${name}".`);
  return read<Card>('recipes', recipe, 'blocks', `${name}.json`);
}

export function pagedDefinition(): Definition {
  const { uses, wiring } = recipeFile;
  // The sample's own part: a link to one record, to come back from, and what the API's own description says.
  const sample = read<{ page: Card; link: unknown; word: Readonly<Record<string, string>>; backend: never }>('packages', 'web', 'test', 'dom', 'paged-list-sample.json');
  const cards = structuredClone(wiring.cards) as unknown as { composition: { stack: { children: unknown[] } }[] }[];
  cards[0]?.composition[0]?.stack.children.push(sample.link);
  const words = Object.fromEntries(Object.entries(wiring.words).map(([language, held]) => [language, { ...held, 'books.one': sample.word[language] }]));
  const overlay: Overlay = {
    owners: wiring.owners,
    entries: [...uses.map(recipeCard), recipeCard('paged-list'), ...(cards as unknown as Card[]), sample.page],
    content: wiring.content,
    words: words as Overlay['words'] & object,
    contract: { calls: wiring.calls as never, backend: { '/v2/books': { get: sample.backend } } },
  };
  return applyOverlay(loadDefinition(join(ROOT, 'definition')), overlay, join(ROOT, 'recipes', 'paged-list', 'recipe.json'));
}

/** The same, as a signed-in visitor's own list: the call marked `visitor`, on an API with their session, and the slice marked. */
export function visitorPaged(): Definition {
  const definition = structuredClone(pagedDefinition()) as unknown as {
    manifest: Record<string, unknown>;
    contract: { apis?: Record<string, unknown>; state: Record<string, Record<string, unknown>>; calls: Record<string, { visitor?: boolean; backend: Record<string, unknown> }> };
    owners: Record<string, { slices: Record<string, Record<string, unknown>> }>;
  };
  definition.contract.apis = { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } };
  const call = definition.contract.calls['books.search'] as { visitor?: boolean; backend: Record<string, unknown> };
  call.visitor = true;
  call.backend['api'] = 'account';
  for (const slice of [definition.contract.state['books'], definition.owners['books']?.slices['books']]) if (slice !== undefined) slice['visitor'] = true;
  return definition as unknown as Definition;
}
