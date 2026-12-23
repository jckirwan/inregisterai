/**
 * Run by `query-functions.test.ts` in its own process, in a fake DOM. SWR holds a call that has not moved and the contract's
 * cache holds one that has, through the same fetcher. It prints what each had fetched.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'Event', 'MutationObserver'] as const) {
  Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
}
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const { createElement, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: useSWR, mutate } = await import('swr');
const { functionsConnector } = await import('../../../../recipes/api-query-functions/connector.ts');
const { ContractProvider, useQuery } = await import('../../src/adapters/react.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');

// The site's one fetcher, taken by SWR and by the connector alike.
const fetched = { shelf: 0, book: 0 };
const fetcher = async (key: keyof typeof fetched): Promise<string> => `${key} ${(fetched[key] += 1)}`;
const connector = functionsConnector({ 'books.get': () => fetcher('book') });

const layer = createContractLayer({
  client: { call: (name: string) => connector({ name, method: 'GET', url: '', headers: {}, input: {} }) } as never,
  state: {},
  actions: {},
  calls: { 'books.get': { purpose: 'x', backend: { method: 'GET', path: '/book' }, returns: 'string' } } as never,
  plan: { owners: {}, names: {}, always: [], pages: {} } as never,
  keepAs: 'query-functions-swr',
});

function View() {
  const shelf = useSWR('shelf', fetcher);
  const book = useQuery('books.get');
  return createElement('p', null, `${shelf.data ?? ''} / ${String(book.value ?? '')}`);
}

const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host as unknown as Element);
const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await act(async () => new Promise(resolve => setTimeout(resolve, 2)));
};
const counts = (): number[] => [fetched.shelf, fetched.book];

await act(async () => root.render(createElement(ContractProvider, { layer }, createElement(View))));
await flush();
const first = counts();
await act(async () => void (await mutate('shelf')));
await flush();
const mutated = counts();
await act(async () => layer.invalidate(['books.get']));
await flush();
const result = { first, mutated, invalidated: counts(), shown: host.textContent };
await act(async () => root.unmount());
layer.close();
console.log(JSON.stringify(result));
process.exit(0);
