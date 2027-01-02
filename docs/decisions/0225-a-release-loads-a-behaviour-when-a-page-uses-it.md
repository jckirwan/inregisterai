# 0225. A release loads a behaviour when a page uses it

**Status:** Proposed, 2027-01-02. Changed in part by [0282](0282-index-holds-the-behaviours-a-typical-page-uses.md).
**Waits for:** the maintainer's yes.
**Box:** Components: the behaviour registry. Releases

Builds on [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md). Nothing in it changes: a behaviour is registered by its card and its code, as before.

## Context

The release split its atoms into one file each, and kept every behaviour in its core. There were a few dozen then. With 93, the core a page waits for had grown by half, and a page that uses two behaviours downloaded them all.

## Decision

- **Each behaviour of the base has a file of its own**, `web/behaviours/<name>.js`. Importing it registers it. The core registers none.
- **`generate` writes the ones a definition's pages use into `web/blocks.js`**, beside the atoms. They are plain imports, so they are there when the page is first drawn. Nothing waits and nothing is drawn twice.
- **One that was not imported is loaded when a page first names it.** A live definition may bring one the site's last build did not. Until it arrives, its atom has no behaviour. The others on that atom wait with it, so they still run in the order written.
- **`web/index.js`, the CommonJS files and the server's files hold every behaviour**, as before.
- **`bun run size` holds the download**: the core, the atoms' stylesheet and a typical page, gzipped, as bytes that come before the first paint (`tools/size/budgets.json`).

## Consequences

- **A site runs `generate` again when it moves to this release.** Its `web/blocks.js` then names the behaviours. A site that does not still works, and each behaviour starts a moment after the page is drawn.
- **A site that imports `web/core.js` and picks its files by hand** imports its behaviours too, for the same reason.
- `registeredBehaviours()` and `BASE_BEHAVIOURS` from the core hold what has been loaded, not every behaviour.
- A site that takes `web/index.js` with no bundler asks for more files.
