/**
 * A long table of mixed cells (issue 362): 300 records and 20 columns, five each of words, two lines, a link and a button,
 * with a switch and a search box that narrow it and a select that sorts it. Written in the shorthand, with invented records.
 */
import { expandNode, expandSchema } from '../../packages/definition/src/shorthand.ts';
import type { CardIndex } from '../../packages/definition/src/shorthand.ts';

const KINDS = ['words', 'lines', 'link', 'button'] as const;
export const COLUMNS = Array.from({ length: 20 }, (_, index) => ({ name: `c${index}`, kind: KINDS[index % 4] as (typeof KINDS)[number] }));

/** The same records every time. `early` is one in five, and half of the titles hold a `q`. */
export function tableRecords(count = 300): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `r${index}`,
    early: index % 5 === 0,
    title: `${index % 2 === 0 ? 'quiet' : 'loud'} record ${index}`,
    rank: (index * 7919) % 997,
    to: `/records/${index}`,
    ...Object.fromEntries(COLUMNS.map((column, place) => [column.name, `${column.kind} ${(index * (place + 3)) % 89}`])),
  }));
}

const record = { key: 'string', early: 'boolean', title: 'string', rank: 'number', to: 'string', ...Object.fromEntries(COLUMNS.map(column => [column.name, 'string'])) };

const cell = ({ name, kind }: (typeof COLUMNS)[number], index: number): unknown => {
  const value = index === 0 ? '@props.record.title' : `@props.record.${name}`;
  if (kind === 'words') return { text: { size: 'small', text: value } };
  if (kind === 'lines') return { stack: { gap: 1, children: [{ text: { size: 'small', text: value } }, { text: { size: 'small', tone: 'muted', text: '@props.record.key' } }] } };
  if (kind === 'link') return { link: { size: 'small', label: value, to: '@props.record.to' } };
  return { button: { emphasis: 'quiet', density: 'compact', label: value } };
};

const CARDS = [
  { name: 'long-row', level: 'block', purpose: 'The cells of one record.', props: { record }, composition: COLUMNS.map(cell) },
  {
    name: 'long-table',
    level: 'block',
    purpose: 'The records in a table.',
    props: { rows: [record] },
    composition: [
      {
        table: {
          captionunseen: true,
          caption: '#long.caption',
          headers: COLUMNS.map(column => ({ text: { text: `#long.${column.name}` } })),
          cells: [{ 'long-row': { each: '@props.rows', as: 'record', key: '@record.key', record: '@record' } }],
        },
      },
    ],
  },
  {
    name: 'long-sorted',
    level: 'block',
    purpose: 'The table in the order chosen.',
    props: { rows: [record], 'by?': 'string' },
    composition: [{ 'long-table': { rows: { '@props.rows': 'sorted', by: '@props.by', direction: 'ascending' } } }],
  },
  {
    name: 'long-list',
    level: 'block',
    purpose: 'The table with what narrows and sorts it.',
    props: { records: [record] },
    local: { words: { shape: 'string', start: '' }, early: { shape: 'boolean', start: false }, sorted: { shape: 'boolean', start: false } },
    composition: [
      {
        stack: {
          gap: 2,
          children: [
            { 'text-field': { name: 'words', label: '#long.words', behaviours: ['live-value'], 'on value': { set: { 'local.words': '@event.value' } } } },
            { switch: { name: 'early', label: '#long.early', 'on change': { set: { 'local.early': '@event.value' } } } },
            { switch: { name: 'sorted', label: '#long.sorted', 'on change': { set: { 'local.sorted': '@event.value' } } } },
            {
              'long-sorted': {
                by: { '@local.sorted': 'match', to: true, then: 'rank', else: '' },
                rows: {
                  '@props.records': 'where',
                  tests: [
                    { field: 'title', is: 'contains', to: '@local.words' },
                    { field: 'early', is: 'equals', to: { '@local.early': 'match', to: true, then: true, else: '' } },
                  ],
                },
              },
            },
          ],
        },
      },
    ],
  },
];

const PAGE = { name: 'long-page', level: 'page', purpose: 'The long table page.', composition: [{ 'long-list': { records: '@data.records' } }] };

export const TABLE_WORDS: Readonly<Record<string, string>> = Object.fromEntries([
  ['long.caption', 'Records'],
  ['long.words', 'Search'],
  ['long.early', 'Early only'],
  ['long.sorted', 'Sort by rank'],
  ...COLUMNS.map(column => [`long.${column.name}`, column.name]),
]);

/** The cards in the long form, read against the cards of the definition they join. */
export function tableCards(base: CardIndex): Record<string, never> {
  const index: Record<string, unknown> = { ...base };
  const cards: Record<string, unknown> = {};
  for (const card of [...CARDS, PAGE]) {
    const long = {
      name: card.name,
      level: card.level,
      kind: 'composition',
      purpose: card.purpose,
      file: `compositions/${card.name}.json`,
      ...(card.level === 'page' ? { route: '/long', frame: 'plain', data: { records: { call: 'long.list' } } } : {}),
      ...('props' in card ? { props: expandSchema(card.props) } : {}),
      ...('local' in card ? { local: Object.fromEntries(Object.entries(card.local as Record<string, { shape: unknown; start: unknown }>).map(([name, one]) => [name, { shape: expandSchema(one.shape), start: one.start }])) } : {}),
      composition: card.composition.map(node => expandNode(node, index as CardIndex)),
    };
    index[card.name] = long;
    cards[card.name] = long;
  }
  return cards as Record<string, never>;
}
