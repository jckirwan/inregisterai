# 0282. `web/index.js` holds the behaviours a typical page uses

**Status:** Proposed, 2027-01-02. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the behaviour registry. Releases
- Changes: [0225](0225-a-release-loads-a-behaviour-when-a-page-uses-it.md), what `web/index.js` holds

## Context

0225 gave each behaviour a file and had `web/index.js` import them all. A site with no bundler asks for every file, so a page waited for about a hundred more of them and 90 kB more, before it was drawn. On a slow line over HTTP/2, a sample page was drawn in 5.2 seconds, against 4.4 with 0.25.0 and 3.6 with 0.24.0.

## Decision

- **`web/index.js` imports the behaviours a typical page uses**, the list in `tools/size/page.json`. The same page is then drawn in about 4.5 seconds.
- **The chunks `web/core.js` always loads are joined into one file.** The bundler cut them into about forty, and every page loads them all. The same page is then drawn in 4.3 seconds. A chunk that `web/mui.js` or a helper loads stays apart, since those load with no browser.
- **Any other is loaded when a page first names it**, as on a site whose list is behind (0225). A press made meanwhile is held (0281).
- `web/index.cjs` and the server's files still hold every behaviour. `web/core.js` with `web/blocks.js` is as it was, and is the faster way to load a page.

## Consequences

- A page that uses a behaviour outside the list, on a site with no bundler, has it a round trip or two after it is drawn. What the behaviour changes at the start changes then.
- `registeredBehaviours()` after importing `web/index.js` names what has been loaded.
- A site that drew a page with `web/index.js` and expected every behaviour in the same turn imports the behaviour's own file too.
