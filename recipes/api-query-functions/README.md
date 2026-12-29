# api-query-functions

For TanStack Query and SWR. Both only cache a function you wrote, so what registers is that function (`queryFn`, `mutationFn`, the SWR fetcher), not the tool. The contract's cache replaces theirs.

## Register it

```ts
const connector = functionsConnector({
  'books.get': (input, { signal }) => fetchBook(String(input.id), signal), // your queryFn or fetcher
  'books.add': input => addBook({ title: String(input.title) }),           // your mutationFn
});
const client = createClient({ baseUrl: '', connector });
```

- A function must throw when the backend refuses. Many fetchers return `res.json()` without looking at `res.ok`; fix that first. Pass `signal` to your request: without it an abort still rejects, but the request runs on.
- The status is read from `error.status` or `error.response.status`. Elsewhere, pass `statusOf`.
- Your function sends its own headers and address. Headers, fixed values in headers and secrets from the contract are not applied to it.
- A call with no function is sent with a plain fetch. Pass `otherwise` to send it another way.
- Do not register a function that goes through `fetchQuery`, `preload` or another cache.

## A content service's own kit

A kit such as Contentful's is a function too. It fills in linked entries and images, so keep it, and shape its answer here once: plain data, never drawn elements. Its token stays in the page as before, which is right only for one that reads published content. To hold it on your server, use your [gateway](../../docs/sign-in.md).

```ts
const news = functionsConnector({
  'news.list': async () => (await contentfulClient.getEntries({ content_type: 'news' })).items.map(({ sys, fields }) => ({ id: sys.id, title: fields.title, picture: fields.cover?.fields.file?.url })),
});
```

## Before and after

```ts
// Before
const { data } = useQuery({ queryKey: ['books', id], queryFn: ({ signal }) => fetchBook(id, signal), staleTime: 60_000 });
```

```ts
// After, with "fresh": 60 on books.get in contract/calls.json
const { value } = useQuery('books.get', { id }); // from @inregister/release/react
```

## Move one call at a time

Add the call to `contract/calls.json`, add its function above, then change the screens that read it. The rest stay on TanStack Query or SWR: `invalidateQueries` and `mutate` work for them as before. Tell each side about the other's writes:

```ts
// a moved action makes an unmoved query old
layer.onOutcome(o => o.status === 'done' && o.action === 'books.add' && queryClient.invalidateQueries({ queryKey: ['shelves'] })); // SWR: mutate('shelves')
// an unmoved write makes a moved call old
useMutation({ mutationFn: renameShelf, onSuccess: () => layer.invalidate(['books.list']) });
```

## What each setting becomes

| Theirs | Here |
|---|---|
| `queryKey`, SWR key | The call name and its input |
| `staleTime` | `fresh` on the call, in seconds (default 30), the same for every screen |
| `gcTime` | No setting. An unused answer is kept five minutes |
| `useMutation`, `useSWRMutation` | An action with a `call`; `invalidates` names the reads it makes old |
| `invalidateQueries`, `mutate(key)` | `invalidates`, or `layer.invalidate([call])`: every input of the call, not one |
| `refetch` | `refetch` on the query |
| `initialData`, `fallbackData` | `layer.prime(call, input, answer)` |
| `select` | A map, for a page's data; otherwise work it out where you draw |
| `keepPreviousData` | A page's data does this. `useQuery` with a new input starts `pending` |
| `enabled`, a `null` key | No match. Do not mount the component until the input is known |
| `refetchOnWindowFocus`, `refetchOnReconnect`, `refetchInterval` | No match. The backend can say data changed: `changes` on the call, with the version its answer gives |
| `retry`, `retryDelay` | No setting. A failed read waits 1 second, doubling to 1 minute, then is tried again while someone listens |
| Cancel on unmount | No match. A screen leaving stops nothing, since the answer is shared. A read is aborted after `wait` (10 seconds) |
| `useInfiniteQuery`, `useSWRInfinite` | No match. Each page is its own entry: put the page in the input |
| Optimistic updates, `setQueryData` | No match. State changes only after the call worked |
| `suspense` | No match |

Keep a query that needs a "No match" row on its tool until you can do without it.

## At the end

Remove the providers, `queryKey`s, `useQuery` wrappers and the library. Keep your request functions: the connector calls them.
