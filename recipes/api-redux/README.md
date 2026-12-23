# Plain Redux: your API functions as the way calls are sent

The contract keeps each call's name, shapes and the one cache. The functions your thunks or sagas call today send the calls,
with the headers and retries they already have. No thunk, saga or reducer is needed to fetch data any more.

## Register it

Copy `connector.ts` into your code. Give it one function for each call you move.

```ts
const connector = reduxApiConnector({
  'books.list': (_input, { signal }) => api.getBooks(store.getState().session.token, { signal }),
  'books.add': input => api.addBook(input).then(response => response.data), // the body, not the wrapper
});
const client = createClient({ baseUrl: '', connector }); // or connectors: { shop: connector }
```

A function gives back the parsed body and refuses by throwing. The status is read from `status`, `response.status` or
`statusCode`. Pass `signal` on, so an abort stops the request. Do not register a function that keeps or memoizes answers.

## Before and after

```ts
// before: a thunk, three reducer cases, a selector and an effect
useEffect(() => { dispatch(loadBooks()); }, []);
const { items, loading, error } = useSelector(selectBooks);
```

```ts
// after
const { value, status, error } = useQuery('books.list');
```

## Moving over, call by call

1. If the request is written inside a `createAsyncThunk` or a saga, move it into a plain function. Both can still use it.
2. Declare the call in the contract and register the function. A call with no function is sent with plain `fetch`.
3. Move the screens. Old thunks and sagas keep working beside them.
4. An old thunk or saga that changes data must tell the contract. Add `mark-old.ts`:

```ts
const marks = [{ when: renameBook.fulfilled.match, calls: ['books.list'] }]; // a saga: its success action
const store = configureStore({ reducer, middleware: defaults => defaults().concat(markOld(marks, calls => layer.invalidate(calls))) });
```

5. A contract action that changes data an old reducer still holds: reload it.

```ts
layer.onOutcome(one => { if (one.action === 'books.add' && one.status === 'done') store.dispatch(loadBooks()); });
```

## Retiring reducers

- **Delete** a slice that only holds a server answer with its `loading` and `error`, and its thunks, sagas, actions and
  selectors. The contract's cache is the only copy. A list filtered or sorted from it is worked out, not stored.
- **Stays in Redux** (or moves to the contract's UI state later): what only this browser knows, such as form drafts,
  selections, open panels and a cart not yet saved. A filter stays and drives a call's input. It never holds the answer.
- **Mixed slice:** take the answer out and keep the rest.
- **Sagas** that order things (wait, race, cancel, a socket) can stay. They should stop storing answers.
- A token kept for the old functions stays until the API has a session source. Then the call goes through the gateway.

## Delete at the end

`mark-old.ts`, the `onOutcome` reloads, the retired slices and, when no state is left, the store.
