# 0284. The first load holds only what a page needs

**Status:** Proposed, 2027-01-02. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms and the block registry. Releases
- Builds on: [0225](0225-a-release-loads-a-behaviour-when-a-page-uses-it.md), for helpers and for following
- Keeps: [0051](0051-several-parts-on-one-page.md), one stylesheet for a page, and [0076](0076-the-stylesheet-asks-for-one-mark-above-an-element.md), rules that are cheap to match

## Context

Many small additions, each fair by itself, took a release over its limits. The atoms' stylesheet was 242,246 bytes where 229,376 may ship, so no release could be built. The core's first load was 101.2 kB of 100, and a typical page 171.2 kB of 166. The limits are not raised.

Three things had grown:

- An atom that changes what is inside it wrote a class for each property, and each class carried the same long selector again.
- Every helper was in the core, also the ones for calendars, pivots and page lists that few pages use.
- The code that follows a live registry was in the core, though a page is drawn before it follows.

## Decision

- **A look an atom writes as a set is one utility.** Where an atom always asks for several properties of the same inner element together, `styles.css` holds them as one utility, `ir-row-tabs` for instance, and the atom names that. It reads the same brand settings. A class with one property that many atoms use stays as it is.
- **A name only the sheet says has two dashes, `--ir--name`.** A release writes each one as a short name, as it does for the names Tailwind makes. A name that an atom, a brand, a site or a test writes keeps one dash. A test holds the line between them.
- **An animation nothing plays is not in the sheet.** Some are for a company's own atoms. They are in the sheet of a registry that has those atoms, and in `tailwind.css` for a site's own build.
- **Helpers few pages use have files of their own:** `dates`, `groups`, `pages` and `words`, in `web/helpers/`. `HELPER_FILES` in `packages/definition` says which helper is where. `generate` writes an import in `web/blocks.js` for each one the pages use, so a page has its answers as it is drawn.
- **One that was not imported is loaded when a page first uses it.** Until it is here its answer is nothing, no answer worked out meanwhile is kept, and the page is walked again. Steps wait for it. A new live definition is laid over the page only once its helpers are here.
- **Following is loaded when a site asks for it.** `followRegistry`, `followDefinition` and `followBrand` return at once as before. What is asked of the handle meanwhile is done in order once the code is here. A file that does not load is asked for again every 5 seconds.
- Server files, CommonJS files and a build from this source still hold everything at once.

## Consequences

- A site runs `generate` again after it updates. Until it does, a page that uses one of these helpers shows nothing in its place for a moment.
- A mistake in what a site gives `followRegistry` is said in the console and not thrown.
- HTML saved by an older release has the older class names, so the looks that are now sets are missing from it until it is drawn again.
- A class an atom wrote is not an interface. A site that copied one, such as `ir:[&>[data-ir-term]]:basis-full`, makes it in its own build.
- A rule for an atom few pages use is still in the one stylesheet. Files for single atoms would go against 0051, and a page from a server would need its list before the first paint.
