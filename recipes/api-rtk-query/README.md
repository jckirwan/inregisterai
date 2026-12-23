# RTK Query as the way calls are sent

The contract keeps each call's name, shapes and the one cache. Your `createApi` endpoints send the calls, so your `baseQuery`
(address, auth headers, retries), `queryFn` and `transformResponse` still run. Needs `@reduxjs/toolkit` 2.16 or newer.

## Register it

Copy `connector.ts` into your code. Give it your api, your store's `dispatch` and one route for each call you move.

```ts
const connector = rtkQueryConnector(shopApi, store.dispatch, {
  'books.list': { query: 'listBooks' },
  'books.get': { query: 'getBook', arg: input => input['id'] },
  'books.add': { mutation: 'addBook' },
});
const client = createClient({ baseUrl: '', connector }); // or connectors: { shop: connector }
```

`arg` is only needed when the endpoint takes something other than the call's input. The api's reducer and middleware stay in
the store.

## Before and after

```tsx
// before
const { data } = useListBooksQuery();
// after
const { value } = useQuery('books.list');
```

## Moving over, call by call

1. Declare the call in the contract. `returns` describes what comes out of `transformResponse`.
2. Add its route. A call with no route is sent with plain `fetch`, as the contract wrote it, with no baseQuery. Give a fourth
   argument to send those another way.
3. Move the screens that use the endpoint's hook. Old hooks and new names run side by side.
4. A contract mutation with a route runs the endpoint's `invalidatesTags`, so old hooks refetch.
5. An old mutation that is not moved yet must tell the contract. Add `mark-old.ts`:

```ts
const marks = [{ when: shopApi.endpoints.renameBook.matchFulfilled, calls: ['books.list'] }];
const store = configureStore({ reducer, middleware: get => get().concat(shopApi.middleware, markOld(marks, calls => layer.invalidate(calls))) });
```

## What to know

- An endpoint that answers `null` gives the contract `{}`, its empty answer: `fetchBaseQuery` writes a success with no body as `null`.
- Every ask is a new request. A request already on its way is waited for first, because RTK Query would hand it back.
- The entry is removed after the answer, unless an old hook is showing it.
- A routed call uses the endpoint's address, method and headers, not the ones in the contract.
- A refusal throws with a numeric `status`. `FETCH_ERROR` and `TIMEOUT_ERROR` have none.
- Do not route an endpoint that uses `merge`, or an infinite query.
- A call whose API has a session source goes through the gateway and never reaches a connector.

## Delete at the end

The generated hooks' uses, `providesTags` and `invalidatesTags` (the contract's `invalidates` does this), `mark-old.ts`, and
endpoints that have become plain requests. Without their routes and the rest of RTK Query, `createApi` can go too.
