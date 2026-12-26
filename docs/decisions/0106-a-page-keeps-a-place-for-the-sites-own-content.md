# 0106. A page keeps a named place for the site's own content

**Status:** Accepted, 2026-12-26, with the merge of #394. For #375.
**Box:** Components: page registry, the page drawer. Adds to [0008](0008-pages-are-described.md) and [0066](0066-atoms-blocks-and-pages.md).

## Context

A site with a shell (a bar, a sidebar) round many pages had two ways to draw it. Each page could wrap itself in the shell block, and then every move drew a new shell and lost what was open in it and where focus was. Or the site drew the shell as separate pages round its router, and the shell stopped being one thing.

A block can have a slot and a page fills it (0066). Nothing let the site fill one: `ir-page` had no place for what a router chose. 0008 already names the outlet.

## Decision

- **A page may write an outlet itself.** The page lists the name in `slots` and marks it with `{ "outlet": "content" }`, usually inside the shell block's own slot. Nothing is new in the format.
- **The drawer draws one empty element there,** `<div data-ir-place="content">`, and never adds to it, takes from it or moves its children.
- **The site gets it by name:** `page.place("content")` on an `ir-page`, or `pagePlace(element, "content")` with `drawPage`. It is the same element before the page is drawn and after. The site puts anything in it: its router's content, or another `ir-page`.
- **One name, one place.** A name marked twice, or inside a list, is refused (IR187).
- **On a server it is empty.** A site may put content in it before sending the page. Taking the page over keeps the element and what is in it.

Not chosen:

- **Moving the children of `ir-page` into the place** (a `slot` attribute). A framework that owns those children later asks the old parent to remove them, and fails (0022).
- **A shadow root with a `<slot>`.** Labels and ARIA do not cross it, as 0022 weighs.
- **A page that holds a page.** IR103 stands: the definition never does. Only the site puts one `ir-page` in another, at run time.
- **A router in the product.** Which page shows stays the site's own.

## Consequences

- A shell is drawn once from the registry and follows it live. Its open menus, typed words and focus stay as the page inside changes.
- A page drawn inside says `"frame": "plain"`, and has no `main` region of its own when the shell has one.
- The shell is a page, so it has a route, which a site's router need not use.
- Each `ir-page` follows its own data. The site hands both the same contract layer, so they share state.
- When a visitor signs out the shell is drawn again and the same place goes back. What the site itself put in it is the site's to clear.
