# api-vue

For a Vue 3 site. The contract keeps each call's name, its shapes and the one cache of answers. Your site keeps its way of sending.

- `connector.ts`: sends a call through a function you already have, or through your ofetch instance. It keeps no answer.
- `use-contract.ts`: `useQuery` and `useName`, which read the contract's cache.

Put both files in your own code.

## Register it

```ts
export const client = createClient({
  baseUrl: '/api',
  connector: vueConnector({
    fetcher: ofetch.create({ onRequest: addYourHeaders }), // or Nuxt's $fetch
    calls: { 'books.list': (input, { signal }) => fetchBooks(input, signal) },
  }),
});
const layer = createContractLayer({ client, ...contract });
createApp(App).use(createPinia()).provide(contractKey, layer).mount('#app');
```

- A call named in `calls` goes to your function. The rest go through `fetcher`.
- Your function must pass `signal` to its request, throw on a refusal, and always ask the backend.
- `fetcher` sends only to your own backend. For another API make a second connector with `api: 'shop'` and its own instance, and give it as `connectors: { shop: ... }`. Your headers then never reach the wrong one.
- With `fetcher`, retries are off and the instance's `baseURL` is not used: the address is already whole.
- ofetch drops its own `timeout` when it is given a signal. Set `wait` on the call in the contract.
- A call to an API with a session source goes through the gateway, never through this.

## Before and after

```ts
// Before: the store holds the answer, and each screen says when to load it.
export const useBooks = defineStore('books', {
  state: () => ({ q: '', rows: [], loading: false }),
  actions: { async load() { this.rows = await api('/books', { query: { q: this.q } }); } },
});
```

```ts
// After: the store holds what the person chose. The contract holds what the backend said.
export const useBooks = defineStore('books', { state: () => ({ q: '' }) });
// In a component:
const books = useBooks();
const { data, status, refetch } = useQuery('books.list', () => ({ q: books.q }));
```

`data` is the cache's own object, not a copy. Do not change it. Copy what a form edits.

## What stays and what leaves

- **Stays in Pinia:** what the site still owns. Filters, the open tab, a draft, a selection.
- **Leaves Pinia:** server answers, their `loading` and `error` flags, and "already loaded" guards.
- **Vue Query:** move each `useQuery` to the contract's `useQuery`. Its `queryFn` body is what `calls` gets. Keep `QueryClientProvider` only while some query still uses it. Its cache, `staleTime` and `invalidateQueries` become the call's `fresh` and the action's `invalidates`.

## Move over call by call

1. Declare one call in the contract and map it to the request you have.
2. Switch every screen that reads that data to `useQuery`, in one change.
3. Delete the state and the action, or the query, for that data.
4. Move writes to contract actions with `invalidates`, so the lists they change are asked again.
5. Do the next. Old stores and queries keep working beside the contract. Only one of them should hold a given answer.

When all are moved, delete the empty stores, `@tanstack/vue-query` if nothing uses it, and `calls` entries that only repeat what `fetcher` does.

## Nuxt

- `useFetch` and `useAsyncData` keep their answer in Nuxt's own payload. That is a second cache: do not use them for a contract call. `$fetch` is fine as the `fetcher`.
- Provide the layer in a plugin with `nuxtApp.vueApp.provide`. Make one per request on the server: a shared one would share answers between visitors.
- `useQuery` fetches nothing while the server renders. The server draws the pending state. To draw data, fetch it on the server, send it to the browser yourself and give it to `layer.prime` on both sides.
- This recipe has not been run inside a Nuxt app.
