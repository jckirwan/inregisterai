/** The page `address-history.test.ts` loads in Chromium: a layer, `ir-page` and two small pages, moved between as a site does. */
import { definePage, IrPage } from '../../src/render/page-element.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { overlayStack } from '../../src/contract/overlays.ts';
import { stateAt } from '../../src/contract/store.ts';
import { defineBlocks } from '../../src/index.ts';
import { definition } from '../../src/definition.ts';

const slice = {
  purpose: 'What the list is narrowed by.',
  shape: { type: 'object', properties: { query: { type: 'string' }, authors: { type: 'array', items: { type: 'string' } }, open: { type: 'boolean' } } },
  initial: { query: '', authors: [], open: true },
  address: { query: 'q', authors: 'author', open: 'open' },
} as const;

const list = { name: 'list-page', level: 'page', kind: 'composition', purpose: 'A list.', route: '/list', address: ['list'], composition: [{ use: 'text', text: { text: { $bind: 'state.list.query' } } }] };
const other = { name: 'other-page', level: 'page', kind: 'composition', purpose: 'Another page.', route: '/other', composition: [] };

defineBlocks();
definePage();
const layer = createContractLayer({
  state: { list: slice },
  actions: { 'list.set': { purpose: 'Sets the filters.', sets: { 'list.query': { $bind: 'args.query' }, 'list.authors': { $bind: 'args.authors' }, 'list.open': { $bind: 'args.open' } } } },
  plan: {
    owners: { list: { provides: ['list', 'list.set'], slices: ['list'], hasCode: false, wait: 1000 } },
    names: { list: 'list', 'list.set': 'list' },
    always: [],
    pages: { 'list-page': { activates: ['list'], warms: [], address: ['list'] } },
  },
});

/** Every words the list page ever showed, so a first drawing of the unfiltered list would be seen. */
const shown: string[] = [];
new MutationObserver(() => {
  const words = document.querySelector('ir-page[route="/list"] ir-text')?.textContent ?? undefined;
  if (words !== undefined && shown[shown.length - 1] !== words) shown.push(words);
}).observe(document.body, { subtree: true, childList: true, characterData: true });

let replaced = 0;
const replace = history.replaceState.bind(history);
history.replaceState = (...given) => {
  replaced += 1;
  replace(...given);
};

const route = (): string => (location.pathname === '/other' ? '/other' : '/list');
const page = document.createElement('ir-page') as IrPage;
page.definition = { ...definition, entries: { ...definition.entries, 'list-page': list, 'other-page': other } } as never;
page.setAttribute('route', route());
page.contract = layer;
document.body.append(page);
addEventListener('popstate', () => page.setAttribute('route', route()));

overlayStack().register('window');

Reflect.set(window, 'test', {
  state: () => stateAt(layer.state.get(), 'list'),
  set: (query: string, authors: string[] = [], open = true) => layer.run({ action: 'list.set', args: { query, authors, open } }),
  move(to: string) {
    history.pushState(null, '', to);
    page.setAttribute('route', route());
    layer.addressChanged();
  },
  open: () => overlayStack().open('window'),
  close: () => overlayStack().close('window'),
  isOpen: () => overlayStack().isOpen('window'),
  shown: () => shown,
  replaced: () => replaced,
});
