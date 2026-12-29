# api-graphql

Sends contract calls to a GraphQL server with plain `fetch`. Copy `connector.ts` into the site. It needs no library. The contract keeps the names, the shapes and the one cache.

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

Give the variables the names in `takes`: the input becomes the variables. One operation in each document. For parsed documents, pass `print(document)` from `graphql`.

## The call card

A GraphQL call names its API and says whether it reads. It has no method and no path. The API is in `contract/apis.json`, also when it is your own backend.

```json
"books.one": { "purpose": "One book.", "backend": { "api": "shop", "reads": true }, "takes": { "id": "string" }, "returns": { "id": "string", "title": "string" } },
"books.add": { "purpose": "Adds a book.", "backend": { "api": "shop", "reads": false }, "takes": { "title": "string" }, "returns": { "id": "string", "title": "string" } }
```

## With a signed-in visitor

When the API has a `session` source `visitor-session` or `provider`, give the connector to your server's [gateway](../../docs/sign-in.md), not to the client. It sends with `send`, where the gateway adds the visitor's token. The connector and the page never see it, and it goes only under the API's own address. For a `site-token` API, see the next part.

```ts
import type { GatewaySend } from '@inregister/release/gateway';

const connectors = { shop: (send: GatewaySend) => graphqlConnector({ endpoint: shopUrl, calls, fetch: send }) };
// createGateway({ contract: GATEWAY_CONTRACT, connectors, ... })
```

## A content service, with the site's own token

A gateway sends only `GET` with a site's own token, so set `useGet`. It is for an API you only read: GraphQL over HTTP allows no mutation by `GET`.

```ts
const cms = (send: GatewaySend) => graphqlConnector({ endpoint: shopUrl, calls, fetch: send, useGet: true });
```

The service must answer `GET`. The document and its variables are in the address, so keep documents short (some services allow 8 KB) and give them nothing private. It needs your own gateway: the registry's takes no connectors.

## A call that stays live

A subscription says when there is a newer answer to a call you already have. Copy `live.ts` too. Your `graphql-ws` client holds the connection, its sign-in and its reconnecting.

```ts
import { createClient as createSocket } from 'graphql-ws';

const live = graphqlLive(createSocket({ url: socketUrl }), {
  'books.one': { document: 'subscription Book($id: ID!) { book(id: $id) { id title } }', pick: data => data['book'] },
});
const layer = createContractLayer({ client, ...contract, live });
```

Say what a message holds: `pick` for the whole new answer, `change` for one change to the last one, neither for "something changed", which asks the call again. The stream is open while a page shows the answer. After a lost connection the call is asked again, since messages were missed. It is not for a call about the signed-in visitor, or an API whose token the gateway adds: use `changes` on the call.

## A call that sends files

Give the field the shape `file` in `takes`, or `["file"]`, and the type your server has for one in the document, often `Upload`. The connector then sends the operation, a map and the files as the GraphQL multipart request convention has it. Your server must take that. Many refuse such a request unless it has a header that makes a browser ask first: add the one yours names in your own `fetch`. It is never sent with `useGet`.

## What is refused

An HTTP failure keeps its status. `errors` with a success status take it from the first known `extensions.code` (400, 401, 403, 404), else 502, and so does partial data unless the call says `partial: true`. A reply that is not GraphQL, or a `pick` that throws, is 502. A network failure and an abort reject as `fetch` does. The error never holds the server's text. To log it, pass `onRefusal(call, status, errors)`, and do not draw it.

## Move over one call at a time

Before, each screen wrote its own request and read `errors` its own way. After, it knows a name: `client.call('books.one', { id })`. Screens you have not moved keep their own requests. `connectors` is by API name, so give the connector an `otherwise` for the calls that have no document yet. It is any other connector, such as the one in [api-query-functions](../api-query-functions/README.md).

## Delete at the end

`otherwise`, the old request helpers, their `errors` handling, and any answers cached for them. No token in page code.
