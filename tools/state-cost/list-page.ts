/**
 * A whole list page written only in the definition (0074): a few hundred records, thirteen filters that all apply at once, a
 * sort, a count and a table of twenty columns. The state-cost gate draws it, and the web and check tests use it as the
 * sample. Written in the shorthand, with invented records.
 */
import { expandItems, expandNode, expandSchema } from '../../packages/definition/src/shorthand.ts';
import type { CardIndex } from '../../packages/definition/src/shorthand.ts';

const GENRES = ['Poetry', 'History', 'Science', 'Travel', 'Drama', 'Essays'];
const FORMATS = ['Hardback', 'Paperback', 'Audio', 'Ebook'];
const AWARDS = ['Shortlist', 'Medal', 'Prize', 'Honour'];

/** The thirty fields of a book: those the filters read, and the rest of the twenty columns and more. */
const WORDS = ['key', 'title', 'author', 'genre', 'format', 'publisher', 'language', 'series', 'shelf', 'condition', 'binding', 'translator', 'added', 'subject', 'isbn'] as const;
const NUMBERS = ['pages', 'published', 'cost', 'score', 'copies', 'loans', 'weight', 'reviews', 'height', 'volume', 'holds', 'reprints'] as const;
const EXTRAS = { tone: 'string', signed: 'boolean', awards: ['string'], samples: ['string'] } as const;

export const COLUMNS = ['title', 'author', 'genre', 'pages', 'published', 'format', 'publisher', 'language', 'cost', 'score', 'copies', 'loans', 'series', 'shelf', 'condition', 'binding', 'weight', 'reviews', 'translator', 'added'] as const;

/** The same books every time: nothing random. */
export function records(count = 350): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, index) => {
    const at = (list: readonly string[], step: number): string => list[(index * step) % list.length] as string;
    const made: Record<string, unknown> = { key: `b${index}` };
    for (const name of WORDS.slice(1)) made[name] = `${name} ${(index * 11) % 83}`;
    for (const [place, name] of NUMBERS.entries()) made[name] = (index * (place + 2)) % 37;
    return {
      ...made,
      title: `${at(['Quiet', 'Paper', 'Salt', 'Glass', 'Winter'], 1)} ${index + 1}`,
      // Every eleventh book has no page count, so a bound drops it and the sort puts it last.
      ...(index % 11 === 10 ? { pages: undefined } : { pages: 600 + ((index * 7919) % 900) }),
      published: 1801 + ((index * 13) % 220),
      cost: 5 + ((index * 31) % 90),
      genre: at(GENRES, 1),
      format: at(FORMATS, 3),
      signed: index % 3 === 0,
      tone: ['warning', '', 'chosen', ''][index % 4],
      awards: AWARDS.filter((_, bit) => ((index >> bit) & 1) === 1),
      samples: index % 9 === 0 ? [] : ['first'],
    };
  });
}

const record = Object.fromEntries([...WORDS.map(name => [name === 'key' ? name : `${name}?`, 'string']), ...NUMBERS.map(name => [`${name}?`, 'number']), ...Object.entries(EXTRAS).map(([name, shape]) => [`${name}?`, shape])]);

/** The filters that are typed: their name in the search group. */
const TYPED = ['pagesMin', 'pagesMax', 'yearMin', 'yearMax', 'costMin', 'costMax', 'words'] as const;

const searchShape = { ...Object.fromEntries(TYPED.map(name => [name, 'string'])), genre: 'string', formats: ['string'], awards: ['string'], signed: 'boolean', samples: 'boolean' };
const searchStart = { ...Object.fromEntries(TYPED.map(name => [name, ''])), genre: '', formats: [], awards: [], signed: false, samples: false };

/** Sets one field of the search group a composition holds. */
const keep = (field: string, to: unknown): unknown => ({ set: { 'local.search': { '@local.search': 'with-field', key: field, to } } });

const typed = (name: (typeof TYPED)[number]): unknown[] => {
  const field = { 'text-field': { name, label: `#list.${name}`, behaviours: ['live-value'], 'on value': keep(name, '@event.value') } };
  if (name === 'words') return [field];
  return [field, { text: { text: '#list.unreadable', when: { [`@local.search.${name}`]: 'read-number', part: 'unreadable' } } }];
};

const ticks = (name: 'formats' | 'awards', source: string, field: string): unknown => ({
  checkbox: {
    name,
    each: { [`@${source}`]: 'values', field },
    as: 'choice',
    key: '@choice',
    label: '@choice',
    checked: { [`@local.search.${name}`]: 'holds', item: '@choice' },
    'on change': keep(name, { [`@local.search.${name}`]: 'toggled', item: '@choice' }),
  },
});

const bound = (field: string, is: 'at-least' | 'at-most', name: string): unknown => ({ field, is, to: { [`@local.search.${name}`]: 'read-number' } });

/** The thirteen tests, all of which apply at once. */
const TESTS = [
  bound('pages', 'at-least', 'pagesMin'),
  bound('pages', 'at-most', 'pagesMax'),
  bound('published', 'at-least', 'yearMin'),
  bound('published', 'at-most', 'yearMax'),
  bound('cost', 'at-least', 'costMin'),
  bound('cost', 'at-most', 'costMax'),
  { field: 'genre', is: 'one-of', to: '@local.search.genre' },
  { field: 'format', is: 'one-of', to: '@local.search.formats' },
  { field: 'awards', is: 'has', to: '@local.search.awards' },
  { field: 'title', is: 'contains', to: '@local.search.words' },
  { field: 'signed', is: 'equals', to: { '@local.search.signed': 'match', to: true, then: true, else: '' } },
  { field: 'samples', is: 'filled', to: '@local.search.samples' },
  { field: 'key', is: 'not-one-of', to: { '@local.showMarked': 'match', to: true, then: [], else: '@props.list.marked' } },
];

interface Written {
  readonly name: string;
  readonly level: string;
  readonly purpose: string;
  readonly props?: unknown;
  readonly local?: Record<string, { readonly shape: unknown; readonly start: unknown }>;
  readonly text?: readonly string[];
  readonly composition: readonly unknown[];
}

const CARDS: readonly Written[] = [
  {
    name: 'record-row',
    level: 'block',
    purpose: 'The cells of one record, one for each column.',
    props: { record },
    composition: COLUMNS.map(name => ({ text: { size: 'small', text: (NUMBERS as readonly string[]).includes(name) ? `@props.record.${name} as number` : `@props.record.${name}` } })),
  },
  {
    name: 'record-grid',
    level: 'block',
    purpose: 'The records as they are given, in a table whose heads stay and whose rows take each record\'s tone (issue 354).',
    props: { rows: [record] },
    composition: [
      {
        table: {
          captionunseen: true,
          caption: '#list.caption',
          // Heads that stay and tinted rows, held to the same limits. The tones are the list the cells are made from.
          stickyheads: true,
          rowhover: true,
          rowtones: '@props.rows',
          headers: COLUMNS.map(name => ({ text: { text: `#list.column.${name}` } })),
          cells: [{ 'record-row': { each: '@props.rows', as: 'record', key: '@record.key', record: '@record' } }],
        },
      },
    ],
  },
  {
    name: 'record-table',
    level: 'block',
    purpose: 'How many records show out of how many, and the records in the order chosen.',
    props: { rows: [record], total: 'number', 'by?': 'string', 'direction?': 'string' },
    composition: [
      {
        stack: {
          gap: 2,
          children: [
            { text: { text: { '@props.rows': 'count' } } },
            { text: { text: '@props.total as number' } },
            { 'record-grid': { rows: { '@props.rows': 'sorted', by: '@props.by', direction: '@props.direction' } } },
          ],
        },
      },
    ],
  },
  {
    name: 'record-list',
    level: 'block',
    purpose: 'A list of records with its filters and its sort.',
    props: { records: [record], list: { marked: ['string'], note: 'string' } },
    local: {
      search: { shape: searchShape, start: searchStart },
      showMarked: { shape: 'boolean', start: false },
      by: { shape: 'string', start: '' },
      direction: { shape: 'string', start: 'ascending' },
    },
    composition: [
      {
        stack: {
          gap: 2,
          children: [
            { columns: { min: 'regular', gap: 2, children: TYPED.flatMap(typed) } },
            { 'field-label': { for: 'genre', text: '#list.genre' } },
            {
              select: {
                field: 'genre',
                name: 'genre',
                'on change': keep('genre', '@event.value'),
                options: [
                  { option: { value: '', label: '#list.any' } },
                  { option: { each: { '@props.records': 'values', field: 'genre' }, as: 'genre', key: '@genre', value: '@genre', label: '@genre' } },
                ],
              },
            },
            ticks('formats', 'props.records', 'format'),
            ticks('awards', 'props.records', 'awards'),
            { switch: { name: 'signed', label: '#list.signed', 'on change': keep('signed', '@event.value') } },
            { switch: { name: 'samples', label: '#list.samples', 'on change': keep('samples', '@event.value') } },
            { switch: { name: 'marked', label: '#list.marked', 'on change': { set: { 'local.showMarked': '@event.value' } } } },
            { 'field-label': { for: 'by', text: '#list.sort' } },
            {
              select: {
                field: 'by',
                name: 'by',
                'on change': { set: { 'local.by': '@event.value' } },
                options: [{ option: { value: '', label: '#list.any' } }, ...['pages', 'title', 'published'].map(name => ({ option: { value: name, label: `#list.column.${name}` } }))],
              },
            },
            { switch: { name: 'descending', label: '#list.descending', 'on change': { set: { 'local.direction': { '@event.value': 'match', to: true, then: 'descending', else: 'ascending' } } } } },
            { text: { text: { '@local.search': 'count', filled: true } } },
            { 'record-table': { rows: { '@props.records': 'where', tests: TESTS }, total: { '@props.records': 'count' }, by: '@local.by', direction: '@local.direction' } },
          ],
        },
      },
    ],
  },
  {
    name: 'list-page',
    level: 'page',
    purpose: 'The list page: the records from the backend, and what the person marked.',
    composition: [{ 'record-list': { records: '@data.records', list: '@state.list' } }],
  },
];

export const WORDS_OF_PAGE: Readonly<Record<string, string>> = Object.fromEntries([
  ['list.caption', 'Records'],
  ['list.any', 'Any'],
  ['list.genre', 'Genre'],
  ['list.sort', 'Sort by'],
  ['list.signed', 'Signed copy'],
  ['list.samples', 'Has a sample'],
  ['list.marked', 'Show marked'],
  ['list.descending', 'Largest first'],
  ['list.unreadable', 'That is not a number we can read'],
  ...TYPED.map(name => [`list.${name}`, name]),
  ...COLUMNS.map(name => [`list.column.${name}`, name]),
]);

/** The cards in the long form, read against the cards of the definition they join. */
export function listCards(base: CardIndex): Record<string, never> {
  const index: Record<string, unknown> = { ...base };
  const cards: Record<string, unknown> = {};
  for (const card of CARDS) {
    const page = card.level === 'page';
    const local = card.local === undefined ? undefined : Object.fromEntries(Object.entries(card.local).map(([name, one]) => [name, { shape: expandSchema(one.shape), start: one.start }]));
    const long = {
      name: card.name,
      level: card.level,
      kind: 'composition',
      purpose: card.purpose,
      file: `compositions/${card.name}.json`,
      ...(page ? { route: '/list', frame: 'plain', data: { records: { call: 'records.list' } } } : {}),
      ...(card.props === undefined ? {} : { props: expandSchema(card.props) }),
      ...(local === undefined ? {} : { local }),
      composition: card.composition.map(node => expandNode(node, index as CardIndex)),
    };
    index[card.name] = long;
    cards[card.name] = long;
  }
  return cards as Record<string, never>;
}

/** The state, action and call of the list page, in the long form. */
export function listContract(): { state: Record<string, never>; actions: Record<string, never>; calls: Record<string, never> } {
  return {
    state: expandItems({ list: { purpose: 'What the person marked, and a note.', shape: { marked: ['string'], note: 'string' }, initial: { marked: [], note: '' } } }, 'state/list.json'),
    actions: expandItems(
      {
        'list.mark': { purpose: 'Keeps what the person marked.', takes: { marked: ['string'] }, sets: { 'list.marked': '@args.marked' } },
        'list.note': { purpose: 'Keeps a note the list does not read.', takes: { note: 'string' }, sets: { 'list.note': '@args.note' } },
      },
      'state/list.json',
    ),
    calls: expandItems({ 'records.list': { purpose: 'The records.', backend: { method: 'GET', path: '/v2/records' }, returns: [record], wait: 15_000 } }, 'calls.json'),
  } as never;
}
