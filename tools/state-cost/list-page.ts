/**
 * A whole list page written only in the definition (0074): a few hundred records, thirteen filters that all apply at once, a
 * sort, a count and a table of twenty columns. The state-cost gate draws it, and the web and check tests use it as the
 * sample. Written in the shorthand, with invented records.
 */
import { expandItems, expandNode, expandSchema } from '../../packages/definition/src/shorthand.ts';
import type { CardIndex } from '../../packages/definition/src/shorthand.ts';

const AREAS = ['North', 'South', 'East', 'West', 'Central', 'Harbour'];
const KINDS = ['House', 'Flat', 'Studio', 'Townhouse'];
const FEATURES = ['Balcony', 'Garage', 'Fireplace', 'Solar'];

/** The thirty fields of a record: those the filters read, and the rest of the twenty columns and more. */
const NUMBERS = ['price', 'size', 'year', 'beds', 'baths', 'floors', 'parking', 'rates', 'fee', 'distance', 'rating', 'views'] as const;
const WORDS = ['key', 'name', 'area', 'kind', 'street', 'agent', 'status', 'heating', 'aspect', 'title', 'zone', 'school', 'listed', 'updated', 'code'] as const;
const EXTRAS = { garden: 'boolean', features: ['string'], photos: ['string'] } as const;

export const COLUMNS = ['name', 'price', 'size', 'year', 'beds', 'baths', 'area', 'kind', 'street', 'agent', 'status', 'heating', 'aspect', 'floors', 'parking', 'rates', 'fee', 'distance', 'rating', 'listed'] as const;

/** The same records every time: nothing random. */
export function records(count = 350): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, index) => {
    const at = (list: readonly string[], step: number): string => list[(index * step) % list.length] as string;
    const made: Record<string, unknown> = { key: `r${index}` };
    for (const name of WORDS.slice(1)) made[name] = `${name} ${(index * 7) % 97}`;
    for (const [place, name] of NUMBERS.entries()) made[name] = (index * (place + 3)) % 50;
    return {
      ...made,
      name: `${at(['Kowhai', 'Rimu', 'Totara', 'Manuka', 'Nikau'], 1)} ${index + 1}`,
      // Every eleventh record has no price, so a bound drops it and the sort puts it last.
      ...(index % 11 === 10 ? { price: undefined } : { price: 300_000 + ((index * 7919) % 900) * 1000 }),
      size: 40 + ((index * 31) % 260),
      year: 1920 + ((index * 13) % 105),
      area: at(AREAS, 1),
      kind: at(KINDS, 3),
      garden: index % 3 === 0,
      features: FEATURES.filter((_, bit) => ((index >> bit) & 1) === 1),
      photos: index % 9 === 0 ? [] : ['front'],
    };
  });
}

const record = Object.fromEntries([...WORDS.map(name => [name === 'key' ? name : `${name}?`, 'string']), ...NUMBERS.map(name => [`${name}?`, 'number']), ...Object.entries(EXTRAS).map(([name, shape]) => [`${name}?`, shape])]);

/** The filters that are typed: their name in the search group. */
const TYPED = ['priceMin', 'priceMax', 'sizeMin', 'sizeMax', 'yearMin', 'yearMax', 'words'] as const;

const searchShape = { ...Object.fromEntries(TYPED.map(name => [name, 'string'])), area: 'string', kinds: ['string'], features: ['string'], garden: 'boolean', photos: 'boolean' };
const searchStart = { ...Object.fromEntries(TYPED.map(name => [name, ''])), area: '', kinds: [], features: [], garden: false, photos: false };

/** Sets one field of the search group a composition holds. */
const keep = (field: string, to: unknown): unknown => ({ set: { 'local.search': { '@local.search': 'with-field', key: field, to } } });

const typed = (name: (typeof TYPED)[number]): unknown[] => {
  const field = { 'text-field': { name, label: `#list.${name}`, behaviours: ['live-value'], 'on value': keep(name, '@event.value') } };
  if (name === 'words') return [field];
  return [field, { text: { text: '#list.unreadable', when: { [`@local.search.${name}`]: 'read-number', part: 'unreadable' } } }];
};

const ticks = (name: 'kinds' | 'features', source: string, field: string): unknown => ({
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
  bound('price', 'at-least', 'priceMin'),
  bound('price', 'at-most', 'priceMax'),
  bound('size', 'at-least', 'sizeMin'),
  bound('size', 'at-most', 'sizeMax'),
  bound('year', 'at-least', 'yearMin'),
  bound('year', 'at-most', 'yearMax'),
  { field: 'area', is: 'one-of', to: '@local.search.area' },
  { field: 'kind', is: 'one-of', to: '@local.search.kinds' },
  { field: 'features', is: 'has', to: '@local.search.features' },
  { field: 'name', is: 'contains', to: '@local.search.words' },
  { field: 'garden', is: 'equals', to: { '@local.search.garden': 'match', to: true, then: true, else: '' } },
  { field: 'photos', is: 'filled', to: '@local.search.photos' },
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
            {
              table: {
                captionunseen: true,
                caption: '#list.caption',
                headers: COLUMNS.map(name => ({ text: { text: `#list.column.${name}` } })),
                cells: [{ 'record-row': { each: { '@props.rows': 'sorted', by: '@props.by', direction: '@props.direction' }, as: 'record', key: '@record.key', record: '@record' } }],
              },
            },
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
            { 'field-label': { for: 'area', text: '#list.area' } },
            {
              select: {
                field: 'area',
                name: 'area',
                'on change': keep('area', '@event.value'),
                options: [
                  { option: { value: '', label: '#list.any' } },
                  { option: { each: { '@props.records': 'values', field: 'area' }, as: 'area', key: '@area', value: '@area', label: '@area' } },
                ],
              },
            },
            ticks('kinds', 'props.records', 'kind'),
            ticks('features', 'props.records', 'features'),
            { switch: { name: 'garden', label: '#list.garden', 'on change': keep('garden', '@event.value') } },
            { switch: { name: 'photos', label: '#list.photos', 'on change': keep('photos', '@event.value') } },
            { switch: { name: 'marked', label: '#list.marked', 'on change': { set: { 'local.showMarked': '@event.value' } } } },
            { 'field-label': { for: 'by', text: '#list.sort' } },
            {
              select: {
                field: 'by',
                name: 'by',
                'on change': { set: { 'local.by': '@event.value' } },
                options: [{ option: { value: '', label: '#list.any' } }, ...['price', 'name', 'size'].map(name => ({ option: { value: name, label: `#list.column.${name}` } }))],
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
  ['list.area', 'Area'],
  ['list.sort', 'Sort by'],
  ['list.garden', 'Has a garden'],
  ['list.photos', 'Has photos'],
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
