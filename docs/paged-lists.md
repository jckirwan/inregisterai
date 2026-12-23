# A list its API searches, sorts and pages

Use this when the API, not the page, does the searching, sorting and paging. For a short list the page already holds, use `where` and `sorted` instead.

## The short way

1. `find` "paged list". `get` `paged-list`. It gives the card, the cards it is made with, and the wiring.
2. `register` all the cards in `cards`, and the wiring with your own names.
3. Point the call at your API's path. It must be in `contract/backend.json`.

The check refuses a piece left out and says how to add it.

## What the wiring says

**The question is state, kept in the address.**

```json
"slices": {
  "books": {
    "shape": { "q": "string", "sort": "string", "direction": "string", "page": "integer", "size": "string" },
    "initial": { "q": "", "sort": "title", "direction": "ascending", "page": 1, "size": "10" },
    "address": { "q": "q", "sort": "sort", "direction": "order", "page": "page", "size": "size" }
  }
}
```

A value equal to its `initial` is left out of the address.

**Whatever narrows or sorts goes back to page 1.**

```json
"books.find": { "takes": { "q": "string" }, "sets": { "books.q": "@args.q", "books.page": 1 } }
```

**The page asks the call with the state.**

```json
"address": ["books"],
"data": { "books": { "call": "books.search", "input": { "q": "@state.books.q", "page": "@state.books.page" } } }
```

The answer holds the rows, the total and the number of pages. It is never copied into state.

**Page links keep the rest of the address.** Give the pagination block `"to": "@address.page"`.

## What the recipe then does

- Rows stay while the next page loads, marked busy.
- Only the newest question is drawn, whatever order answers arrive in.
- A page past the end goes to the last one.
- A failure keeps what was there, says so, and offers to try again.
- A screen reader hears the sorted column and the page.
- The page links stay where they are in the window as the rows change height.

## Drawing the first page on a server

```ts
const asked = pageInputs(definition, page, search); // { books: { call, input } }
const books = await api(asked.books.call, asked.books.input);
const html = renderPageToHtml({ definition, page: page.name, address: search, data: { books } });
```

In the browser, give the same answer to the cache before the page is drawn, so it is not asked again:

```ts
layer.prime(asked.books.call, asked.books.input, books);
```

This works for public calls only. A signed-in visitor's list is asked for in the browser: nothing says who a server's answer was drawn for, and `prime` does not take it.

## A signed-in person's own list

Orders, customers, messages. Use the recipe as it is, and say two things about it.

```json
"books.search": { "visitor": true, "backend": { "method": "GET", "path": "/v2/books", "api": "account" } }
```

```json
"slices": { "books": { "visitor": true, "shape": { … }, "address": { … } } }
```

Mark the call `visitor`, or give it an API with a visitor's session. Then mark the slice it is asked with. Without that mark the check refuses it (IR670): the next person would get this one's search words and page. Add `"needs": "signed-in"` to the page.

The address keeps what was pressed or typed: the search words, the order, the page and the size. It never holds a row or anything taken from one (IR661). So a link or a reload gives the same view, to whoever is signed in, with their own rows. When the visitor leaves, the slice goes back to its start and the address is written again without them.

One number comes from their data. A link to page 9 of a list that now has 5 pages goes to page 5, so the address shows how many pages there are, as the last page link does.

## Your site's own routing

The view is the query of the address, so your routing must carry it. `ir-page` draws the links and reads the address. Your site changes the address. It has to do three things.

1. Keep the query when a link is pressed. `clickedRoute` says which page a link goes to. `link.href` has the query too.
2. Tell the layer the address changed.
3. Do the same on Back and Forward.

```js
import { clickedRoute } from '@inregister/web';

const page = document.querySelector('ir-page');

addEventListener('click', event => {
  const route = clickedRoute(definition, event);
  if (route === undefined) return;
  event.preventDefault();
  const link = event.composedPath().find(one => one instanceof HTMLAnchorElement);
  history.pushState(null, '', link.href); // with the query, not the route alone
  page.setAttribute('route', route);
  layer.addressChanged();
});

addEventListener('popstate', () => {
  page.setAttribute('route', location.pathname);
  layer.addressChanged();
});
```

`history.pushState(null, '', route)` loses the search, the sort and the page.

On a server, pass the request's query to `pageInputs` and to `renderPageToHtml` as `address`.
