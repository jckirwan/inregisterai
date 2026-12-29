/**
 * The page the wake-cost tool wakes (issue 422): about 2,800 elements, drawn from six calls, as a site with its content in a
 * content system has. Its longest text on the first screen arrives with an entrance, as a site's own would. It has what a site has
 * round its words too (issue 441): a bar at the top with a picture for each brand, and a way back to the top. Invented words.
 */
import { expandItems, expandNode, expandSchema } from '../../packages/definition/src/shorthand.ts';
import type { CardIndex } from '../../packages/definition/src/shorthand.ts';

export const PAGE = 'wake-page';
const LISTS = ['books', 'films', 'records', 'maps', 'letters', 'prints'] as const;
/** How many items each call gives. */
const ITEMS = 11;

const item = { id: 'string', title: 'string', kicker: 'string', words: 'string', tags: ['string'], points: [{ id: 'string', title: 'string', words: 'string' }] };

/** The same answers every time. A new object at each ask, as a client gives. */
export function answers(): Record<string, unknown> {
  return Object.fromEntries(
    LISTS.map(list => [
      `${list}.list`,
      Array.from({ length: ITEMS }, (_, index) => ({
        id: `${list}-${index}`,
        title: `${['Quiet', 'Paper', 'Salt', 'Glass', 'Winter'][index % 5]} ${list} ${index + 1}`,
        kicker: `Shelf ${(index * 7) % 13}`,
        words: 'A short note on what this holds, who made it and why it was kept, long enough to run over two or three lines on a phone.',
        tags: ['Poetry', 'History', 'Science', 'Travel'].slice(index % 2),
        points: Array.from({ length: 2 }, (_, point) => ({ id: `p${point}`, title: `Part ${point + 1}`, words: 'What is in this part, and where to look for it.' })),
      })),
    ]),
  );
}

const CARDS = [
  {
    name: 'wake-card',
    level: 'block',
    purpose: 'One item: what it is, its tags, and its parts in a drawer.',
    props: { entry: item },
    composition: [
      {
        card: {
          body: [
            {
              stack: {
                gap: 3,
                children: [
                  { text: { size: 'small', tone: 'action', text: '@props.entry.kicker' } },
                  { heading: { rank: 3, text: '@props.entry.title' } },
                  { text: { text: '@props.entry.words' } },
                  { row: { narrow: 'wrap', gap: 2, children: [{ tag: { each: '@props.entry.tags', as: 'tag', key: '@tag', label: '@tag' } }] } },
                  { stack: { each: '@props.entry.points', as: 'point', key: '@point.id', gap: 1, children: [{ heading: { rank: 4, text: '@point.title' } }, { text: { size: 'small', text: '@point.words' } }] } },
                  { button: { emphasis: 'secondary', icon: 'check', label: '#wake.more' } },
                ],
              },
            },
          ],
        },
      },
    ],
  },
  {
    name: PAGE,
    level: 'page',
    purpose: 'The page the wake-cost tool wakes.',
    composition: [
      { bar: { stick: 'top', children: [{ image: { name: 'logo' } }, { text: { text: '#wake.name' } }] } },
      {
        stack: {
          gap: 6,
          padding: 4,
          children: [
            { heading: { rank: 1, text: '#wake.title' } },
            { stack: { enter: 'rise', children: [{ text: { text: '#wake.lede', measure: 'none' } }] } },
            { row: { narrow: 'wrap', gap: 2, children: [{ button: { label: '#wake.more' } }] } },
            { 'text-field': { name: 'find', label: '#wake.find' } },
            ...LISTS.map(list => ({
              stack: {
                gap: 4,
                children: [
                  { busy: { label: '#wake.loading', when: { [`@status.${list}`]: 'equals', to: 'pending' } } },
                  { heading: { rank: 2, text: `#wake.${list}` } },
                  { columns: { min: 'regular', gap: 4, children: [{ 'wake-card': { entry: '@item', each: `@data.${list} as item`, key: '@item.id', enter: 'rise', stagger: 'regular' } }] } },
                ],
              },
            })),
          ],
        },
      },
      { bar: { stick: 'bottom', hug: true, bare: true, children: [{ button: { move: 'up', iconframe: 'padded', emphasis: 'primary', label: '#wake.top', behaviours: ['scroll-to-top'] } }] } },
    ],
  },
];

const WORDS: Readonly<Record<string, string>> = {
  'wake.name': 'The library',
  'wake.top': 'Back to top',
  'wake.title': 'What the library holds',
  'wake.lede': 'The library keeps what people bring to it: books, films, records, maps, letters and prints. Each one has a note on where it came from and who looked after it. Nothing here is rare, and all of it was used. Come in on any day, ask for what you like, and take a seat by the window while it is found for you. If you have something to add, leave it at the desk with a line on why it matters.',
  'wake.more': 'See more',
  'wake.loading': 'Loading',
  'wake.find': 'Find',
  ...Object.fromEntries(LISTS.map(list => [`wake.${list}`, `The ${list}`])),
};

/** The bundle a site hands the runtime, with the page, its card and its calls added. */
export function wakeDefinition<T extends { entries: unknown; words: unknown; contract: unknown }>(base: T): T {
  const index: Record<string, unknown> = { ...(base.entries as object) };
  for (const card of CARDS) {
    const data = Object.fromEntries(LISTS.map(list => [list, { call: `${list}.list` }]));
    index[card.name] = {
      name: card.name,
      level: card.level,
      kind: 'composition',
      ...(card.level === 'page' ? { route: '/wake', frame: 'plain', data } : { props: expandSchema(card.props) }),
      composition: card.composition.map(node => expandNode(node, index as CardIndex)),
    };
  }
  const words = base.words as Record<string, Record<string, string>>;
  const calls = expandItems(Object.fromEntries(LISTS.map(list => [`${list}.list`, { purpose: `The ${list}.`, backend: { method: 'GET', path: `/${list}` }, returns: [item] }])), 'calls.json');
  return { ...base, entries: index, words: { ...words, en: { ...words['en'], ...WORDS } }, contract: { state: {}, actions: {}, calls } };
}
