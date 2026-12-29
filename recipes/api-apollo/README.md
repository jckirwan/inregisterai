# api-apollo

Sends contract calls through the site's own Apollo Client 4. Copy `connector.ts` into the site. Every query and mutation is `no-cache`, so the contract's cache stays the only one. Your link chain still runs.

## Register it

```ts
import { apolloConnector, statusLink } from './api-apollo/connector.ts';

const apollo = new ApolloClient({ link: ApolloLink.from([statusLink, authLink, httpLink]), cache: new InMemoryCache() });
const shop = apolloConnector({
  client: apollo,
  calls: {
    'books.one': { document: BOOK_QUERY, pick: data => data['book'] },
    'books.add': { document: ADD_BOOK_MUTATION, pick: data => data['addBook'] },
  },
});
const client = createClient({ baseUrl, settings, connectors: { shop } });
```

- The call's input becomes the variables.
- `statusLink` keeps the HTTP status of a `401` sent as `application/graphql-response+json`. Without it, the status comes from `extensions.code`, or is 502.
- Apollo adds `__typename` to answers. Return from `pick` what `returns` names.
- With data masking on, fields held only in fragments are hidden. Mark them `@unmask` or select them in the document.
- The abort signal goes in `context.fetchOptions`. A link that replaces `fetchOptions` or `headers` must spread the old ones.

## The call card

A GraphQL call names its API and says whether it reads. It has no method and no path. The document says what is done. The API is in `contract/apis.json`, also when it is your own backend.

```json
"books.one": { "purpose": "One book.", "backend": { "api": "shop", "reads": true }, "takes": { "id": "string" }, "returns": { "id": "string", "title": "string" } }
```

## A call that stays live

A subscription says when there is a newer answer to a call you already have. Copy `live.ts` too. Apollo's link holds the connection, its sign-in and its reconnecting.

```ts
// socket is the graphql-ws client you gave to GraphQLWsLink
const live = apolloLive({ client: apollo, socket, calls: { 'books.one': { document: BOOK_SUBSCRIPTION, pick: data => data['book'] } } });
const layer = createContractLayer({ client, ...contract, live });
```

Say what a message holds: `pick` for the whole new answer, `change` for one change to the last one, neither for "something changed", which asks the call again. The stream is open while a page shows the answer. After a lost connection the call is asked again, since messages were missed. It is not for a call about the signed-in visitor, or an API whose token the gateway adds: use `changes` on the call.

## A call that sends files

A call whose `takes` has a `file` is refused until you say `sendsFiles: true`. Apollo's own HTTP link writes an empty object for a file, so first give the client a link that sends them, such as an upload link. The files are then in the variables, by the names in `takes`.

## What is refused

HTTP failures keep their status (`ServerError`). GraphQL errors (`CombinedGraphQLErrors`) with a success status take it from `extensions.code` (400, 401, 403, 404), else 502. Partial data is refused unless the call says `partial: true`. The thrown error never holds the server's error text; your error link can still log it.

## Before and after

```ts
// Before: the screen holds the document, and Apollo's cache holds a copy of the answer.
const { data } = useQuery(BOOK_QUERY, { variables: { id } });
// After: the screen knows a name, and the contract's cache holds the answer.
const book = await client.call('books.one', { id });
```

## Move over one call at a time

Screens you have not moved keep `useQuery` and Apollo's cache. The two do not share answers, so after a moved mutation, refetch the old queries that show the same data, and the other way round. Calls to the same API with no document yet can go to `otherwise`, any other connector.

## Delete at the end

The `useQuery` and `useMutation` hooks, type policies and cache updates, `ApolloProvider` and `@apollo/client/react`. Keep the client, its links and the documents. For an API with a `session` source, the connector is given to your server's gateway, with the client's `HttpLink` sending with the gateway's `send`. [api-graphql](../api-graphql/README.md#with-a-signed-in-visitor) shows how. Put no token in page code. For an API with the site's own token, make the `HttpLink` with `useGETForQueries: true`: the gateway sends only `GET` with one.

## urql

Untested: urql is not installed here and nothing was run against it. This recipe does not take a urql client. urql has a cache of its own, and `network-only` still writes to it. The simple path is `api-graphql` with the same documents (`print(document)`), passing your token-adding code as its `fetch`.
