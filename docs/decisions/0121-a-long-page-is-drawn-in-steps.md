# 0121. A long page is drawn in steps, its first screen first

**Status:** Proposed, 2026-12-26. Built, in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: the page registry.

## Context

A page was drawn whole before any of it was seen. On the sample's longest page, about 1,300 blocks, that took a third of a second, and four times that on a slow phone. Everything past the first screen was work nobody was looking at yet.

## Decision

- **The page drawer draws about a screen and a half, lets the browser paint, and draws the rest from the top down**, a little after each paint. Nothing is added above what is already there, so nothing a person sees moves.
- **There is one way to draw.** A part still to come is a piece that draws nothing. Each step is the same walk that every change to the page makes.
- **Only layout may have gaps**: `stack`, `container` and `columns`. A table, a form or a card is drawn whole, and so is what a behaviour works over.
- **A page opened at a place on it is drawn whole**: one reached by Back, Forward or a reload, or with a `#name`. So is a page a server drew, or one whose typed words are being given back.
- `ir-page` does this by itself. `drawPage` and `renderPage` still draw at once, unless given `inSteps`.
- While parts are still to come the page's element has `data-ir-drawing`. A test or a tool waits for it to go.
- **No skeleton.** The first screen is there as soon as a skeleton would be.

## Consequences

- Find in page and a screen reader reach the whole page a moment later than its first screen, about half a second on a desktop.
- A long table is one block, so it is still drawn in one go.
- A site's own test that reads a long `ir-page` as soon as it appears must wait for `data-ir-drawing` to go.
