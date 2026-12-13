/**
 * Runs the React adapter's `useQuery` in a fake DOM (happy-dom), in its own process, for `packages/web/test/use-query.test.ts`.
 * It prints one JSON line: what was counted.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'Event', 'MutationObserver'] as const) {
  Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
}
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const { createElement, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { ContractProvider, useQuery } = await import('../../src/adapters/react.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
type Call = import('@inregister/definition').Call;

const CALLS = {
  'posts.list': { purpose: 'x', backend: { method: 'GET', path: '/posts' }, returns: { type: 'object', properties: { items: { type: 'array' } } } },
  'posts.broken': { purpose: 'x', backend: { method: 'GET', path: '/broken' }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;

const asked: string[] = [];
const client = {
  call(name: string) {
    asked.push(name);
    return name === 'posts.broken' ? Promise.reject(new Error('The call "posts.broken" failed with status 400.')) : Promise.resolve({ items: [] });
  },
};
const plan = { owners: {}, names: {}, always: [], pages: {} };
const layer = createContractLayer({ client: client as never, state: {}, actions: {}, calls: CALLS, plan, keepAs: 'use-query' });

// Counts every subscribe the adapter makes, through the layer's own handles.
let subscribes = 0;
const counted = {
  ...layer,
  query(call: string, input?: unknown) {
    const handle = layer.query(call, input);
    return {
      ...handle,
      subscribe(listener: () => void) {
        subscribes += 1;
        return handle.subscribe(listener);
      },
    };
  },
};

const seen: string[] = [];
function View({ call, tick }: { call: string; tick: number }) {
  // A new input object every draw, with the same content: the adapter must treat it as the same query.
  const result = useQuery(call, { page: 1, tick: 0 });
  seen.push(`${call}:${result.status}:${tick}`);
  return createElement('p', null, result.status);
}

const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host as unknown as Element);
const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await act(async () => new Promise(resolve => setTimeout(resolve, 1)));
};

// 1. One component drawn again 100 times: one subscribe, one fetch.
for (let tick = 0; tick < 100; tick += 1) {
  await act(async () => root.render(createElement(ContractProvider, { layer: counted as never }, createElement(View, { call: 'posts.list', tick }))));
}
await flush();
const stable = { subscribes, fetches: asked.filter(name => name === 'posts.list').length, status: host.textContent };

// 2. A failed call, with 50 components mounting after it failed: one fetch, the rest wait out the back-off.
await act(async () => root.render(createElement(ContractProvider, { layer: counted as never }, createElement(View, { call: 'posts.broken', tick: 0 }))));
await flush();
for (let count = 1; count <= 50; count += 1) {
  const many = Array.from({ length: count }, (_, index) => createElement(View, { key: index, call: 'posts.broken', tick: count }));
  await act(async () => root.render(createElement(ContractProvider, { layer: counted as never }, ...many)));
}
await flush();
const failed = { fetches: asked.filter(name => name === 'posts.broken').length, status: host.textContent?.slice(0, 6) ?? '' };

await act(async () => root.unmount());
layer.close();
console.log(JSON.stringify({ stable, failed }));
process.exit(0);
