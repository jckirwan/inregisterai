/**
 * The page the state-cost gate draws, and the contract it reads (issue 277). One part reads each kind of state, so a change to
 * one key has exactly one place it may touch. Written in the long form, as the loader gives it.
 *
 * Reader parts, in page order (the ones that change size are last, so a grown part moves nothing drawn after it):
 * - `static`: reads nothing. It must never change.
 * - `ui`: reads the UI-only key `cost.tab`.
 * - `word`: reads a word of the definition, which a live definition changes.
 * - `tabs`: a composition that holds its own local value (the tab chosen).
 * - `pick`: reads the UI-only list `cost.picks`, which grows by one.
 * - `price`: reads the API call `price.get`, pending until it answers.
 * - `rows`: reads the API call `rows.list`, which the backend can say changed.
 */
import { expandItems } from '../../packages/definition/src/shorthand.ts';
import { definition } from '../../packages/web/src/definition.ts';

/** Each part sits alone in a wrapper, so the gate can say which part a change touched: the wrapper's place is the part's number. */
const part = (...nodes: unknown[]): unknown => ({ use: 'stack', slots: { items: nodes } });

/** The parts, in page order, by the name the gate uses for each. */
export const PARTS = ['static', 'ui', 'word', 'tabs', 'pick', 'price', 'rows'] as const;
export type PartName = (typeof PARTS)[number];

export const PAGE = {
  name: 'cost-page',
  level: 'page',
  kind: 'composition',
  route: '/cost',
  purpose: 'The page the state-cost gate draws.',
  frame: 'plain',
  data: { price: { call: 'price.get' }, rows: { call: 'rows.list' } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          part({ use: 'text', text: { text: 'Static part' } }),
          part({ use: 'text', text: { text: { $bind: 'state.cost.tab' } } }),
          part({ use: 'heading', props: { rank: 2 }, text: { text: { $word: 'cost.title' } } }),
          part({ use: 'tabs', props: { tabs: ['a', 'b', 'c'].map(key => ({ key, label: `Tab ${key}`, body: `Body ${key}` })) }, text: { label: 'Local' } }),
          part({ use: 'stack', each: { $bind: 'state.cost.picks' }, as: 'pick', key: { $bind: 'pick.id' }, slots: { items: [{ use: 'text', text: { text: { $bind: 'pick.id' } } }] } }),
          part(
            { use: 'busy', when: { $bind: 'status.price', via: 'equals', args: { to: 'pending' } }, text: { label: 'Loading price' } },
            { use: 'text', text: { text: { $bind: 'data.price.label' } } },
          ),
          part(
            { use: 'busy', when: { $bind: 'status.rows', via: 'equals', args: { to: 'pending' } }, text: { label: 'Loading rows' } },
            { use: 'stack', each: { $bind: 'data.rows' }, as: 'row', key: { $bind: 'row.id' }, slots: { items: [{ use: 'text', text: { text: { $bind: 'row.id' } } }] } },
          ),
        ],
      },
    },
  ],
};

const SHORT = {
  slices: {
    cost: {
      purpose: 'What the cost page shows.',
      shape: { tab: 'string', note: 'string', picks: [{ id: 'string' }] },
      initial: { tab: 'one', note: '', picks: [{ id: 'p1' }] },
    },
  },
  actions: {
    'cost.pick': { purpose: 'Remembers the tab chosen.', takes: { tab: 'string' }, sets: { 'cost.tab': '@args.tab' } },
    'cost.note': { purpose: 'Remembers a note that no part of the page reads.', takes: { note: 'string' }, sets: { 'cost.note': '@args.note' } },
    'cost.addPick': {
      purpose: 'Adds one pick to the list.',
      takes: { picks: [{ id: 'string' }] },
      sets: { 'cost.picks': '@args.picks' },
    },
  },
  calls: {
    'price.get': { purpose: 'The price.', returns: { label: 'string' }, wait: 15_000 },
    'rows.list': { purpose: 'The rows.', returns: [{ id: 'string' }], wait: 15_000, fresh: 1, changes: { by: [] } },
  },
};

/** The contract of the cost page, in the long form. */
export function contract(): { state: never; actions: never; calls: never } {
  const state = expandItems(SHORT.slices, 'state/cost.json');
  const actions = expandItems(SHORT.actions, 'state/cost.json');
  const calls = expandItems(SHORT.calls, 'calls.json');
  return { state, actions, calls } as never;
}

/** The definition the page draws: the product's, with the cost page and its contract. The runner pushes changes of it over `/live`. */
export function costDefinition(title: string, other = 'Other'): Record<string, unknown> {
  const words = { ...definition.words, en: { ...definition.words['en'], 'cost.title': title, 'cost.other': other } };
  return { ...definition, entries: { ...definition.entries, [PAGE.name]: PAGE }, words, contract: contract() };
}
