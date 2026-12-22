# 0088. A page's call may follow shared state

**Status:** Proposed, 2026-12-23. Adds to [0011](0011-one-doorway-to-the-backend.md), [0012](0012-state-slices-keys-and-owners.md), [0062](0062-the-product-ships-atoms-and-recipes.md) and [0073](0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md)
**Box:** State: API, UI only, the state registry. Components: behaviours, the page registry

## Context

A list its API searches, sorts and pages is on most sites. Everything for it looked present: a slice kept in the address, named calls, table and pagination recipes. One thing was missing. A page's `data.*.input` could not read state: `"@state.books.page"` was sent to the backend as those words. So a site had to write the list in its own code, and an AI tool had nothing to get and nothing to be refused by.

## Decision

- **A page's call input may bind shared state.** `"input": { "page": "@state.books.page" }`. When the value changes, the call is asked again. Calls are kept by their call and input, so the page follows only the newest question: a late answer to an older one is kept under its own key and never drawn. What is on the page stays while the next answer loads, and after a failure.
- **The state is the only copy of the question. The API cache is the only copy of the answer.** No action copies an answer into state (IR621 stays).
- **A person's action that makes a failed call out of date asks it again at once,** without waiting out the back-off.
- **A server asks the same question.** `pageInputs(definition, page, search)` gives each call's input for an address. The browser takes the answer with `prime` and does not ask again.
- **`@address.<name>`** is the page's address with one field left to add, for page links.
- **Behaviours, not atom settings:** `mark-busy` (rows stay, marked busy), `within-count` (a page past the end goes to the last), `hold-place` (page links stay put as rows change height).
- **The list is a recipe, `paged-list`.** `get` gives its card, every card it is made with, and the wiring. No new block in the product.
- **The check refuses a piece left out:** IR664 an input that cannot follow or does not fit, IR665 no loading or failure read, IR666 not in the address, IR667 a search or sort that keeps the page, IR668 a typed page link that drops the rest, IR669 state nothing changes.

"A new search goes to page 1" is the action's own `sets`, not a rule inside the runtime: it is plain to read in the definition, and IR667 catches its absence.

- **What is kept belongs to whoever it was shown to** ([0060](0060-the-signed-in-visitor-and-the-gateway.md), [0075](0075-a-sign-in-that-cannot-tell-says-so.md)). A visitor's rows go at once when that visitor leaves, whatever the newest question is doing. The rule is in the shared follower, not in each adapter. Public rows stay. `prime` never takes a visitor's answer, since nothing says who the server drew it for.

- **A page hears only what a card raised.** A composition may name an event `search`, `change`, `select` or `toggle`, and the browser fires its own by those names from elements inside. Every event a block or behaviour raises is a `CustomEvent` and none of the browser's is, so only those are heard. Refusing the names in the check was the other way: it needs a list that grows with the browsers, and it would break `tabs`, `combobox`, `calendar` and the data grid.

## Consequences

- A page is known to be paged by a call input named `page`. An API that names it another way, or pages by cursor, gets IR666 as a warning only, and no IR667.
- Following a page's data lives in the core (`follow-data.ts`). `ir-page` and React's `usePageData` use it, so a list keeps its rows the same way in each. Vue and Svelte draw through `ir-page`. `useQuery` is one call for a site's own component and keeps nothing of the last question.
- A link on the page keeps the view on the way back only if the site's own routing keeps the query of `link.href`.
