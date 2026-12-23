# Laravel

For a site whose backend is Laravel. Copy `connector.ts` (and `maps.ts` for lists) into your code.

```ts
import { laravelConnector } from './connector.ts';

const client = createClient({ baseUrl: '/api', connector: laravelConnector() });
```

It sends `Accept: application/json`. Before the first write it asks `/sanctum/csrf-cookie`, sends the `XSRF-TOKEN` cookie back decoded as `X-XSRF-TOKEN`, and after a 419 asks once more and sends the write once more. A refusal is a `LaravelError` with `status` (401, 403, 419, 422, 429), `errors` for a 422 and `retryAfter` for a 429. A 204 answers `{}`. It keeps no answer.

It sends only to the page's own origin, or the one you name with `origin: 'https://api.example.com'` (exact match). Anything else throws before a request goes out, `csrfCookie` too. It follows no redirect. So another API registered to it by mistake gets no token and no cookies.

## Before and after

```ts
await axios.get('/sanctum/csrf-cookie');                 // before, in each screen
const { data } = await axios.post('/api/books', form);
await layer.run({ action: 'books.save', args: form });   // after: the call is named in the contract
```

Move one call at a time. Add it to the contract, point one screen at its name, and leave the old code for the rest: both share the same cookie. At the end delete the axios instance, its CSRF and 419 handling, and the hand-written calls.

## Query

PHP keeps only the last of `ids=1&ids=2`, and the `boolean` rule does not take `true`. The connector writes `ids[]=1&ids[]=2`, `filter[author]=x`, and `1` or `0`. An empty search arrives as `null`, so validate it as `nullable|string`.

## Lists

Describe in `returns` what Laravel answers. A closed object refuses fields it does not name, so let the rest through:

```json
"returns": { "data": [{ "id": "integer", "title": "string", "[key]": {} }], "links?": {}, "meta": { "total": "integer", "last_page": "integer", "[key]": {} } }
```

Turn it into the `paged-list` shape with a map (0035): the contract keeps Laravel's own answer and the page reads rows, total and pages.

```json
"books.rows": { "purpose": "Rows of books.", "from": "books.search", "shape": { "rows": [{ "key": "string", "cells": ["string"] }], "total": "integer", "pages": "integer" } }
```

```ts
const mappers = { 'books.rows': pagedRows((book: Book) => ({ key: String(book.id), cells: [book.title] })) }; // to createContractLayer
```

In the page: `"books": { "call": "books.search", "map": "books.rows", "input": { "page": "@state.books.page", "per_page": "@state.books.size" } }`. Use `paginate()`. `simplePaginate()` and `cursorPaginate()` have no total or last page, so `paged-list` cannot show them; the map throws.

## Field messages

The layer has no way to set state from a failed call, and no block reads a refusal by itself. This works with what there is: a state slice, an action that sets it, and `field-error` bound to it.

```json
"updates.refuse": { "takes": { "email": "string" }, "sets": { "updates.refused.email": "@args.email" } }
{ "field-error": { "for": "email", "text": "@state.updates.refused.email", "when": "@state.updates.refused.email" } }
```

```ts
layer.onOutcome(outcome => {
  if (outcome.action === 'updates.save' && outcome.status === 'failed')
    void layer.run({ action: 'updates.refuse', args: { email: fieldErrors(outcome.error)['email'] ?? '' } });
});
```

Clear the slice in `updates.save`'s own `sets`, so a save that works removes the message.

## Signed-in sites

- **Same origin, or subdomains of one domain.** Sanctum's SPA sign-in uses Laravel's own session cookie. Make login and logout ordinary calls. These answers are not marked as the visitor's, so keep them in no kept slice, and sign out with a full page load. On subdomains use `laravelConnector({ origin: 'https://api.example.com', credentials: 'include' })`, and set `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS` and `supports_credentials`.
- **Pages with `needs: "signed-in"`, or no token or cookie in reach of the page.** Give the API `session: { "source": "visitor-session" }`. The calls then go through your gateway, not this connector. The gateway sends a bearer token, not Laravel's cookie, so issue a Sanctum API token at sign-in, keep it with `sessionCookie()`, and give a `visitor` adapter that checks it. Through the gateway arrays are written `ids=1&ids=2` and booleans `true`: name a list field `ids[]` and use `0 | 1`. A 422's field messages and a 204 do not pass through it.

## Inertia and Livewire

With Inertia, controllers hand props to the page and validation comes back as a redirect with `errors` props, never a 422. This recipe is only for JSON routes you call beside that. With Livewire, the server draws and keeps the state in its own protocol, and none of this applies.

Tested against a local server that answers as Laravel 13's docs describe. No PHP was run.
