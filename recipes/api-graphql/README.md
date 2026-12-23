# api-graphql

Sends contract calls to a GraphQL server with plain `fetch`. Copy `connector.ts` into the site. It needs no library.
The contract keeps the names, the shapes and the one cache.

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

Give the variables the names in `takes`: the input becomes the variables. One operation in each document. For parsed
documents, pass `print(document)` from `graphql`.

## The call card

A GraphQL call names its API and says whether it reads. It has no method and no path.
The API is in `contract/apis.json`, also when it is your own backend.

```json
"books.one": { "purpose": "One book.", "backend": { "api": "shop", "reads": true }, "takes": { "id": "string" }, "returns": { "id": "string", "title": "string" } },
"books.add": { "purpose": "Adds a book.", "backend": { "api": "shop", "reads": false }, "takes": { "title": "string" }, "returns": { "id": "string", "title": "string" } }
```

## With a signed-in visitor

When the API has a `session` source `visitor-session` or `provider`, give the connector to your server's
[gateway](../../docs/sign-in.md), not to the client. It sends with `send`, where the gateway adds the visitor's token.
The connector and the page never see it, and it goes only under the API's own address.
A `site-token` API does not work here: the gateway sends only `GET` with one, and this sends `POST`.

```ts
import { createGateway } from '@inregister/release/gateway';
import { GATEWAY_CONTRACT } from './generated/contract/gateway.ts';
import { graphqlConnector } from './api-graphql/connector.ts';

const gateway = createGateway({
  contract: GATEWAY_CONTRACT,
  settings: { 'shop.url': shopUrl },
  adapters: { 'company-id': companyId },
  connectors: { shop: send => graphqlConnector({ endpoint: shopUrl, calls, fetch: send }) },
  clientOf,
  subjectKey,
});
```

## What is refused

An HTTP failure keeps its status. `errors` with a success status take it from the first known `extensions.code` (400,
401, 403, 404), else 502, and so does partial data unless the call says `partial: true`. A reply that is not GraphQL, or
a `pick` that throws, is 502. A network failure and an abort reject as `fetch` does. The error never holds the server's
text. To log it, pass `onRefusal(call, status, errors)`, and do not draw it.

## Move over one call at a time

Before, each screen wrote its own request and read `errors` its own way. After, it knows a name:
`client.call('books.one', { id })`. `connectors` is by API name, so give the connector an `otherwise` for the calls
that have no document yet.

```ts
const overHttp = async (r: ConnectorRequest) => {
  const answer = await fetch(r.url, { method: r.method, headers: r.headers, body: r.body ?? null, signal: r.signal ?? null });
  if (!answer.ok) throw Object.assign(new Error(`The call "${r.name}" failed.`), { status: answer.status });
  return answer.json();
};
graphqlConnector({ endpoint, calls, otherwise: overHttp });
```

Screens you have not moved keep their own requests, side by side.

## Delete at the end

`otherwise`, the old request helpers, their `errors` handling, and any answers cached for them. No token in page code.
