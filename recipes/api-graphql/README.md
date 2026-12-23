# api-graphql

Sends contract calls to a GraphQL server with plain `fetch`. Copy `connector.ts` into the site. It needs no library.
The contract keeps the names, the shapes and the one cache. This only sends a call and gives the answer back.

## Register it

```ts
const shop = graphqlConnector({
  endpoint: settings['shop.url'] + '/graphql',
  calls: {
    'books.one': { document: 'query Book($id: ID!) { book(id: $id) { id title } }', pick: data => data['book'] },
    'books.add': { document: 'mutation Add($title: String!) { addBook(title: $title) { id title } }', pick: data => data['addBook'] },
  },
});
const client = createClient({ baseUrl, settings, connectors: { shop } });
```

The call's input becomes the variables, so give the variables the names in `takes`. Put one operation in each document.
If the site holds parsed documents, pass `print(document)` from `graphql`.

## The call card

<!-- TO FOLLOW: the GraphQL call card. A GraphQL read is sent by POST and has no REST method. -->
For now a read is written as `GET`. The connector always sends `POST` and ignores the card's method and path.

```json
"books.one": { "purpose": "One book.", "backend": { "method": "GET", "path": "/graphql", "api": "shop" }, "takes": { "id": "string" }, "returns": { "id": "string", "title": "string" } }
```

## What is refused

| What came back | `status` |
|---|---|
| An HTTP status that is not a success | That status |
| `errors` with a success status | From the first known `extensions.code` (400, 401, 403, 404), else 502 |
| Partial data (some fields failed) | The same. Set `partial: true` on a call to take what came |
| Not one of the two GraphQL media types, bad JSON, no `data`, or `pick` throws | 502 |

A network failure and an abort reject as `fetch` rejects them. The thrown error never holds the server's error text.
To log that text, pass `onRefusal(call, status, errors)`, and do not draw it.

## Before and after

```ts
// Before: each screen writes its own request and reads `errors` its own way.
const { data } = await (await fetch(url, { method: 'POST', body: JSON.stringify({ query: BOOK, variables: { id } }) })).json();
// After: the screen knows a name.
const book = await client.call('books.one', { id });
```

## Move over one call at a time

`connectors` is by API name, so give the connector an `otherwise` for the calls that have no document yet.

```ts
const overHttp = async (r: ConnectorRequest) => {
  const answer = await fetch(r.url, { method: r.method, headers: r.headers, body: r.body ?? null, signal: r.signal ?? null });
  if (!answer.ok) throw Object.assign(new Error(`The call "${r.name}" failed.`), { status: answer.status });
  return answer.json();
};
graphqlConnector({ endpoint, calls, otherwise: overHttp });
```

Screens you have not moved keep their own requests. Both work side by side.

## Delete at the end

`otherwise`, the old request helpers, their `errors` handling, and any cache of answers the site kept for them.
A call to an API with a session source goes through the gateway, never through this connector. Put no token in page code.
