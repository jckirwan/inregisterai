# api-axios

Sends the contract's calls through the axios 1 instance your site already has. Interceptors, base address, params serializer, XSRF settings and refresh logic still run. The contract keeps the names, the shapes and the one cache.

## Register it

Put `connector.ts` in your own code, then give it to the client when you make it.

```ts
const client = createClient({
  baseUrl: '',                                  // the instance already knows its base address
  connector: axiosConnector(api),               // the app's own backend
  connectors: { shop: axiosConnector(shopApi, { api: 'shop' }) } // another API, by its name
});
```

- `baseUrl` is `''` or the same text as the instance's `baseURL`. Either way the base is added once. A different relative text would be added on top of it.
- A whole address (another API's) is sent as it is. The instance still adds its own headers, so use one instance per backend: a token meant for one must not reach another. An instance refuses a call to an API other than the one named in `api`.
- If a response interceptor already returns `response.data`, pass `{ unwrapped: true }`.
- If you set `paramsSerializer`, the query is handed to it as values. If not, the address is sent as the contract wrote it.
- Turn off any caching adapter on this instance. The contract's cache is the only one.
- Set a `timeout` on the instance. The contract's cache stops waiting after the call's `wait`, but does not abort a read.
- An interceptor that renames fields changes the answer. The contract checks it against the call's `returns`.
- A call whose API names a session source goes to the gateway, not to this instance.

## Before and after

```ts
// Before: the address and the shape are written at each use.
const { data } = await api.get<Book>(`/books/${id}`);

// After: the call has a name in contract/calls.json.
const book = layer.query('books.get', { id }); // or useQuery('books.get', { id })
```

## Move one call at a time

Registering the connector moves no code of yours. Old `api.get` and `api.post` calls keep working on the same instance.

1. Add the call to `contract/calls.json` with its method, path, `takes` and `returns`.
2. Read it with `useQuery` or a page's data, or send it from an action.
3. Delete the old function. Repeat.

While both run, the two do not share a cache. When an old write changes what a moved read shows, call `layer.invalidate(['books.list'])`.

## At the end

Delete the old request functions, their types and any store or cache that only held their answers. Keep the instance and its interceptors: they are what the connector sends through.
