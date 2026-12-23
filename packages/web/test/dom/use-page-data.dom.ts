/**
 * Runs the React adapter's `usePageData` in a fake DOM, in its own process, for `packages/web/test/use-page-data.test.ts`.
 * The page's call follows shared state (0088), and each answer is given when the script says. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'Event', 'MutationObserver'] as const) {
  Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
}
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
console.error = () => {};

const { createElement, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { ContractProvider, usePageData } = await import('../../src/adapters/react.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
type Call = import('@inregister/definition').Call;

const CALLS = {
  'books.search': { purpose: 'x', backend: { method: 'GET', path: '/books' }, takes: { type: 'object', properties: { page: { type: 'integer' } } }, returns: { type: 'object', properties: { at: { type: 'integer' } } } },
} as unknown as Record<string, Call>;

const held = new Map<number, { give: () => void; fail: () => void }>();
const client = {
  call: (_name: string, input: { page: number }) =>
    new Promise((resolve, reject) => held.set(input.page, { give: () => resolve({ at: input.page }), fail: () => reject(new Error('down')) })),
};
const layer = createContractLayer({
  client: client as never,
  state: { list: { purpose: 'x', shape: { type: 'object', properties: { page: { type: 'integer' } } }, initial: { page: 1 } } } as never,
  actions: { toPage: { purpose: 'x', sets: { 'list.page': { $bind: 'args.page' } } } } as never,
  calls: CALLS,
  keepAs: 'use-page-data',
});

const PAGE = { name: 'list-page', data: { books: { call: 'books.search', input: { page: { $bind: 'state.list.page' } } } } };
let now = '';
function View() {
  const loaded = usePageData(PAGE as never);
  now = `${(loaded.data['books'] as { at?: number } | undefined)?.at ?? '-'} ${loaded.status['books']}`;
  return createElement('p', null, now);
}

const host = document.createElement('div');
document.body.append(host);
const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await act(async () => new Promise(resolve => setTimeout(resolve, 1)));
};
const step = async (run: () => void): Promise<string> => {
  await act(async () => run());
  await flush();
  return now;
};
const toPage = (page: number): void => void layer.run({ action: 'toPage', args: { page } });

const root = createRoot(host as unknown as Element);
const seen: Record<string, string> = {};
seen['first'] = await step(() => root.render(createElement(ContractProvider, { layer: layer as never }, createElement(View))));
seen['answered'] = await step(() => held.get(1)?.give());
seen['asked page 2'] = await step(() => toPage(2));
seen['asked page 3'] = await step(() => toPage(3));
seen['page 3 answers'] = await step(() => held.get(3)?.give());
seen['page 2 answers late'] = await step(() => held.get(2)?.give());
seen['asked page 4'] = await step(() => toPage(4));
seen['page 4 fails'] = await step(() => held.get(4)?.fail());

console.log(JSON.stringify(seen));
process.exit(0);
