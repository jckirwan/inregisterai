# 0051. Several parts on one page: one blocks stylesheet per page, and a shadow root per part when isolation is wanted

**Status:** Accepted, 2026-12-14, by the maintainer. The stylesheet it calls `web/blocks.css` is named `web/ir-atoms.css` by [0066](0066-atoms-blocks-and-pages.md). [0199](0199-what-opens-floats-and-stays-on-the-screen.md) adds two anchors to its closed list.
**Box:** Components: atoms, block registry (the blocks' stylesheet, `web/blocks.css`), the page drawer. Also UI config and brand (a brand per root, 0007) and the registry (the stylesheet it serves).

Adds to [0016](0016-html-first-and-agnostic.md), [0045](0045-block-utilities-carry-the-ir-prefix.md) and the one-runtime rule of issue [#125](https://github.com/jckirwan/inregisterai/issues/125). Weighs [0022](0022-blocks-and-frameworks-that-own-the-dom.md) again without replacing it. Issue [#153](https://github.com/jckirwan/inregisterai/issues/153).

The maintainer accepted both layers: (1) one shared blocks stylesheet per page, installed by the runtime, with a second copy or another release refused in development and in CI and warned in production; and (2) an opt-in shadow-root part that adopts the same shared sheet. The build is a later change. Until it lands, the reproduction in `tools/frameworks/parts.ts` stays report only.

## Context

A page can be made of parts built apart: micro-frontends, islands, widgets dropped into a host. Each part that compiles the blocks' CSS in its own build carries its own copy of the blocks' stylesheet. Every copy uses the same class names (`ir:flex`) in the same cascade layer (`inregister`), so for each class the copy that loaded last wins. Nothing says so.

#78 and #135 keep the blocks apart from a host's own CSS: one layer, rules kept to the blocks' elements, the `ir:` prefix. They say nothing about two InRegisterAi parts on one page, and nothing about a part that must not leak into its host or take anything from it.

### What the reproduction shows

`bun run frameworks` now draws two parts on one page in a real browser (`tools/frameworks/parts.ts`): part A with the release's whole stylesheet, part B with a copy built by its own Tailwind from narrow content globs. Every box both parts draw is held to how it looks with one whole stylesheet. It is report only until this record is built. The numbers from the first run, with 1962 block boxes across both parts:

| Case | What happens | Boxes changed |
|---|---|---|
| Part B's smaller copy (85 utilities against 755) loads last | It redefines the classes it has, after the whole copy's later utilities, so a later class no longer wins: text alignment, sizes and positions move | 77 |
| The same two copies, the smaller one first | Nothing: the control | 0 |
| A copy of an older release loads last (two theme names mapped to other settings) | Every block that uses those names takes the older look | 1086 |
| Part A unloads and takes its copy | Part B's blocks drew right only because part A's whole copy was there; 84 of part B's boxes lose classes | 1779, 84 of them in part B |
| Part B's brand stylesheet, generated from an older definition of brand `a`, loads last | Both parts take part B's settings for brand `a` | 1187 |
| A second copy is on the page | Nothing is said in the console | |

It also puts part A in a shadow root with both stylesheets adopted and none on the page, to see what an isolated part costs today:

| Case | Part A boxes changed, of 1870 | Among them |
|---|---|---|
| Shadow root, `data-brand="a"` on the host | 493 | `box-shadow` on 17, `translate` on 11, `rotate`, `scale`, `transform` and `background-image` on 8 each; a divider loses its border style; some boxes are drawn in another order, so they do not line up with the light page |
| Shadow root, no `data-brand` on the host | 1869 | every colour: the brand's default rule is anchored on `:root` and never matches |

The rules anchored on the document do not reach in, and Tailwind's `@property` rules (43 in the sheet) are not taken from a shadow root's sheet, so a utility that reads one with no fallback draws nothing.

### What does not cross a shadow boundary

These hold for any stylesheet used inside a shadow root, and decide most of the costs below:

1. **Rules anchored on the document never match inside.** `:root`, `html`, `body`, a `[data-brand]` on the page's root, a dark-mode class on `html`: none of them is an ancestor of anything in a shadow root. Each needs a `:host` twin in the sheet the part adopts. The brand stylesheet already writes `:host([data-brand="a"])` beside `[data-brand="a"]`, but its default (`:root:not([data-brand])`) and its shared settings rule have no twin for a host with no `data-brand`, and the blocks' stylesheet has its `html` rule (for a page with a sticky bar) and six `body` selectors.
2. **The attributes those rules read must be on the part's host element.** If the page chooses a brand or a dark mode on `html`, the part's host must carry the same attribute, or a twin rule has nothing to match.
3. **`@property` is per document.** A registered property (its initial value and its type) is taken from the page's own sheets, not from a shadow root's. Tailwind relies on it for transforms, gradients, shadows and rings. A part that adopts the sheet alone loses them without a word. They have to be registered on the document from script (`CSS.registerProperty`), read out of the sheet, walking into `@media`, `@supports` and `@layer`.
4. **Inherited values cross; selectors do not.** Custom properties set on the host are inherited inside, so brand settings set by `:host([data-brand])` reach every block. A rule on the page that names a block's inner element does not.

## Decision

### 1. One blocks stylesheet per page, by rule

Like the one runtime of #125, a page has one blocks stylesheet, of one release.

- **It comes from one place**: the release's `web/blocks.css` or the stylesheet the registry serves. A part never compiles the blocks' CSS into its own bundle. A part's own coded blocks keep using the preset (`web/tailwind.css`), which writes no `ir:` classes, so it cannot meet the blocks' copy (0045).
- **The runtime installs it, once.** A small call in the web target (`installBlocksStylesheet(root)`, working name) parses the sheet once per page into one `CSSStyleSheet` held on the global object under `Symbol.for('inregister.stylesheet')`, beside `inregister.runtime.copies`. Every caller gets the same object. For the page it is adopted on `document`; for a shadow part, on that root. It returns a disposer. Where `adoptedStyleSheets` is missing it falls back to one `<style>` element.
- **A second copy is refused, except in production.** The sheet carries its release in a custom property on its scope (`--ir-release: "<version>"`, working name). The runtime reads it when it finds a second `inregister` copy or a copy of another release. In development and in CI it refuses: it does not install the second copy, and it stops with a message and a fix, so the build or the test run fails. In production it warns once in the console, with the same fix, and keeps the page drawing.
- **The script and the sheet come from one release.** The release names both in one manifest, each with a content hash, so a cached old sheet cannot meet a new runtime. The release build checks the sheet: its `:host` twins are present, it has no `@import`, and it stays under a size budget.
- **Brands follow the same rule.** One brand stylesheet per page, from the same place. Two parts that need two brands choose them with `data-brand` on their own root (0007), never by each loading its own copy of a brand under the same name.

### 2. A part may draw inside its own shadow root, when isolation is wanted

A **part**, not a block. The boundary is the part's root element: everything the part draws is inside it.

- The one stylesheet from point 1 is adopted on the part's shadow root (shared, not copied), with the brand stylesheet.
- The part's brand is `data-brand` on its host element. The brand stylesheet's `:host(...)` twins apply it inside. Any attribute the page sets on `html` that the sheets read (dark mode) is mirrored onto the host by the install call.
- The sheet a part adopts is built for it: every rule anchored on the document gets a `:host` twin, from a closed list of known anchors (`:root`, `html`, `body`, `[data-brand]`, the dark-mode attribute). The release build fails on any other anchor, rather than ship a rule that never matches.
- The install call registers the sheet's `@property` rules on the document with `CSS.registerProperty`, once per page, skipping any already registered.
- **Lifecycle.** Each part has its own root, its own abort signal for its listeners, and a dispose that can be called twice, which takes off what install put on the host and drops its listeners. A part unmounted while its mount is still waiting cancels the mount. Taking a part off the page never takes the shared sheet off: the sheet stays while any root still uses it.

### 3. Where the boundary may sit

A part boundary is legal only where 0022's reasons do not apply.

- **Allowed**: the root of a whole part. Everything a list, form, fieldset, label, table, dialog or tab set holds is inside the same root as the element that owns it.
- **Never**: a boundary between a list and its items, a form and its controls, a fieldset and its legend and controls, a label and the control it names (`for`, `aria-labelledby`, `aria-describedby`, `aria-controls`), a table and its cells, or a tab list and its panels. These are the cases 0022 rejected a shadow root per block for, and they stay rejected.
- **The check enforces it.** A page or composition may mark a part (`"part": true` on a node, working name). The check refuses a part inside any block whose card names a native owner (the `stable` and `keyed` blocks of 0022, and `list`, `term-list`, `table`), and refuses a bind or an id reference that crosses a part's edge. The code is the next free one in the structure area. The WCAG 2.2 AA gate (0017) also runs with each sample page drawn inside a shadow-root part, in every brand.

### 4. Parts drawn on the server

A server-drawn part is written as declarative shadow DOM: `<template shadowrootmode="open">` inside the part's host, with a `<link rel="stylesheet">` to the one release sheet inside it (the browser shares the fetched file). When the script starts, the install call swaps the link for the shared adopted sheet. A host whose stack cannot pass declarative shadow DOM through (some still strip `<template>`) draws the part in the light DOM, under the one page sheet from point 1. That fallback is the default, and it is exactly the HTML-first page of 0016.

### 5. 0022 stands

A shadow root per block stays rejected. This record adds a boundary at the part, which holds a whole tree of blocks, so no native owner is split from what it owns. 0022's option A said a shadow root could still serve a purely visual block; that is unchanged and not taken up here.

## Options

### A. One stylesheet per page, and nothing more

Point 1 only. Parts share one sheet from the release or the registry; a second copy or another release is told.

- Fixes every case in the table above but the shadow-root one: no part's copy loads last, because there is no part copy.
- Cost: small. A runtime call, a release marker, a manifest, and docs for micro-frontend hosts. The release must be shared by every part on a page, which is a deploy rule: all parts move to a new release together, or the page holds the older one until they do.
- Gives no isolation: a host's own CSS is still only kept out by the layer, the scope and the prefix (#78, 0045), which the frameworks run already proves on four hosts.

### B. A shadow root per part, with the one stylesheet

Points 1 to 4.

- Fixes the same cases, and gives full isolation for a part dropped into a host it must not touch.
- Costs:
  - The `:host` twins, the closed anchor list and its build gate, mirroring attributes onto the host, and `@property` registered from script. Each is small; together they are the most code in this record, and each is a place a quiet failure hides, which is why each has a build gate or a browser test.
  - First paint: the sheet must be installed before the part draws. A server-drawn part needs declarative shadow DOM, and its fallback is the light DOM.
  - Accessibility checks must look inside shadow roots. axe does; the gate must be run that way and proved to find a planted fault inside a part.
  - A page's own focus styles, find-in-page and print rules that target the part's insides do not reach in. The part's look comes from brand settings only, which is the rule anyway.
  - A boundary is a new thing for the check to hold.

### C. Per-part copies with their own names

Each part builds its own sheet with its own prefix or layer name, so copies never meet.

- No shared release needed.
- Costs: breaks 0045's one literal prefix, multiplies the stylesheet by the number of parts, and lets two parts on one page drift apart in look, which is the drift the product exists to stop (0002). Rejected.

### D. A shadow root per block

0022's option A. Rejected there for accessibility, and nothing here changes that. Not reopened.

## Recommendation

**Take A now, and B as an opt-in on top of it.** A is the rule: one blocks stylesheet per page, from the release or the registry, installed once by the runtime, with a second copy or another release refused in development and CI and warned in production. B is for a part that must be isolated: a shadow root on the part's root, the same shared sheet adopted, the brand by `data-brand` on the host, `:host` twins from a closed list, `@property` registered on the document, and a boundary the check holds to a whole part. Server-drawn parts use declarative shadow DOM where the stack passes it through, and the light DOM otherwise. 0022 is unchanged.

## How it is proved

- `bun run frameworks` with `IR_PARTS_STRICT=1`: every case in the table keeps every block box as it is with one sheet, the second-copy message fires once, and the shadow-root part draws the same boxes as the light page, `translate`, shadows and gradients included. The check then becomes strict in CI.
- A part in a shadow root on the Tailwind 3 host and the Tailwind 4 host of the frameworks run: 0 host changes, 0 block changes.
- `bun run a11y` with each page also drawn inside a shadow-root part, in every brand, with a planted fault inside a part that the gate must find.
- A mistake file for the check: a part inside a `form`, and a label bound across a part's edge.
- A release test: the sheet has a `:host` twin for each known anchor, no unknown anchor, no `@import`, and stays under its size budget; the manifest names the sheet and the script by hash.
- A lifecycle test: mount and unmount twice, unmount during a waiting mount, dispose twice. The shared sheet stays while another part uses it, and nothing is left on a host.

## Consequences

- A site made of parts installs the blocks' stylesheet one way, and every part on a page moves to a new release together.
- A part that compiled the blocks' CSS into its own bundle is refused in development and CI, and warned once in production; nothing is installed twice.
- The build is a later change. Until then `bun run frameworks` reports the cases in the table and does not fail on them; it becomes strict when the build lands.
- The brand stylesheet gains `:host` twins for its default and shared rules, and the blocks' stylesheet gains them for its `html` and `body` rules.
- The check gains one rule in the structure area, and `docs/troubleshooting.md` its message.
- `docs/using-in-a-site.md` gains a section for pages made of parts.

## Implementation note

Built in issue [#153](https://github.com/jckirwan/inregisterai/issues/153). The decision above is unchanged; this says how it was built, and what was left.

**Layer 1, one blocks stylesheet per page.**

- `installBlocksStylesheet({ root, css, brands, mode })` in `packages/web/src/stylesheet.ts`, as named. One `CSSStyleSheet` per kind (blocks, brands), held under `Symbol.for('inregister.stylesheet')`, adopted by the document or a shadow root, counted per root, with a `<style>` per root where constructed sheets are missing. The sheet stays while any root uses it; the last disposer takes it off. Left out, `css` is read from the page's own `<link>` or `<style>` marked `data-ir-stylesheet`, or the only blocks stylesheet on the page.
- The mark is `--ir-release: "<version>"`, first in the `inregister` layer, on the scope (`scopedToBlocks`). The brand stylesheet carries `--ir-brands: "<definition name> <fingerprint>"`, a hash of the rest of the sheet. The runtime's own release is `packages/web/src/release.ts`, which the release builder reads too.
- A second copy, a sheet of another release than the runtime, a second brand stylesheet, or a second runtime of another release throws in development and warns once in production, naming both. In production it only warns and leaves the second copy alone (the maintainer's decision), so a live part never goes blank: a stray sheet from a newer release may hold classes the shared one lacks. Development or production follows the bundler's `process.env.NODE_ENV`; with no bundler (no `process`) it is production. The release build keeps that expression for the site's bundler rather than writing in its own guess.
- The check runs on every install and when a block connects, walking the page's sheets again only when their number changed. A page that links its sheets itself and never installs is still told.
- `web/manifest.json` names the script (`web/index.js`, `web/core.js`) and the sheet, each with its SHA-256 and a copy named by it (`web/blocks.<hash>.css`). Code-split chunks already carry a hash in their names.
- The release build gate (`stylesheetGate` in `packages/release/src/css.ts`): no `@import`, every document anchor from the closed list with its `:host` twin (`packages/generate/src/anchors.ts`), the release mark present, and under `STYLESHEET_BUDGET`, 200 KiB. The sheet is 160,213 bytes today.

**Layer 2, a shadow-root part.**

- `mountPart(host, { shadow, css, brands, mode, draw })` in `packages/web/src/part.ts`: one call for a part in the page or in its own shadow root. Its own abort signal, a dispose that can be called twice, a guard against mounting twice on one host, and a mount that waits (`css` or `brands` as promises) cancelled by dispose.
- The shadow root adopts the same shared object. `data-brand` is copied from `html` onto a host with none, and kept in step; a host's own brand is kept. There is no dark-mode attribute in the product (a dark look is a brand, chosen by `data-brand`, and `prefers-color-scheme` crosses as it is), so `data-brand` is the one mirrored attribute.
- The closed anchor list is `:root`, `html`, `body` (twin `:host`), `[data-brand="x"]` (twin `:host([data-brand="x"])`), `:root:not([data-brand])` (twin `:host(:not([data-brand]))`), and `:root:has()` or `html:has()`, which style the document itself and need no twin. The blocks' stylesheet has no anchor that needs a twin (its `html:has(ir-bar)` styles the document's scroll padding). The brand stylesheet gained `:host(:not([data-brand]))` for the default brand.
- `@property` and `@font-face` are put on the document in one small adopted sheet of their own while any shadow-root part lives, rather than by `CSS.registerProperty`, so they can be taken off again. Registering on the document is the same either way.
- A node may say `"part": true`. The page drawer draws it inside a shadow root on `<div data-ir-part>` (`display: contents`), adopting the installed sheets; with none installed and none linked it draws in the light DOM. On the server, `renderPageToHtml({ partStylesheets })` writes each part as declarative shadow DOM with a `<link>` per sheet; left out, parts stay in the light DOM.
- Blocks looked up ids and the focused element in the document, which a shadow root hides. The field's notes (`aria-describedby`, `aria-invalid`), the menu, the sortable list, the sidebar and the page drawer's focus keeping now look in the tree they are drawn in (`packages/web/src/blocks/root.ts`). The frameworks run found the field one: an error field drew without its error border inside a part.

**The check.** IR141, in the structure area: a part inside a `stable` or `keyed` block, a list, a term list or a table; a field reference across a part's edge; or `part` not `true`. Mistake file `examples/mistakes/part-splits-a-form.json`.

**What proves it.** `bun run frameworks` is strict, always (`IR_PARTS_STRICT` is gone). Each case below runs before (each part's sheets as `<style>` elements, as pages were) and after (each part mounts with `mountPart`, in production, as the site is once fixed: part B brings no copy of its own). After must change 0 boxes. Where part B brings its own copy, the same page runs twice more: in development part B's mount must be refused, and in production it must keep drawing, warn, and leave the copy on.

| Case | Before | After | Production, stray copy left on | Development |
|---|---|---|---|---|
| fewer-last | 77 of 2061 | 0 | 0, warned, left on | refused |
| fewer-first (control) | 0 | 0 | 0, warned, left on | |
| older-last | 1094 of 2061 | 0 | 0, warned, left on | refused, naming 0.6.0 and 0.7.0 |
| part-gone (part B's boxes) | 84 of 92 | 0 | | |
| brand-fight | 1203 of 2061 | 0 | 0, warned, left on | refused |
| shadow-part | 539 of 1969 | 0 | | |
| shadow-part, no `data-brand` on the host | 1968 of 1969 | 0 | | |

A stray copy left on still changes 0 boxes here because the shared sheet is adopted, and adopted sheets come after every `<link>` and `<style>` in the cascade: the shared sheet wins each rule it holds in the same layer. A stray's own extra classes still apply, which is why production leaves it on. Where constructed sheets are missing, the shared sheet is a `<style>` put last in the head, so it still comes after a copy already there, but not after one added later.

`bun run a11y part` draws every sample page inside a shadow-root part, in every brand, language and width, under axe, and must find an image with no text planted inside a part. `packages/web/test/stylesheet.test.ts` holds the lifecycle; `packages/release/test/one-stylesheet.test.ts` the gate, the manifest and the brand stylesheet's twins and mark.

**Left for later.**

- A shadow-root part on the Tailwind 3 and Tailwind 4 hosts of the frameworks run. The four hosts are measured with the light page only.
- The `layout` CSS the server writes for masonry and columns is copied into each declarative shadow root, but the client draws a part's layout itself once it starts, as it does for the page.
- A part drawn by the drawer from `"part": true` lives as long as the page; it is not counted, so it never takes the shared sheet off.
