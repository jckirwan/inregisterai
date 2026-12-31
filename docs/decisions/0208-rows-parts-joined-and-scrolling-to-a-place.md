# 0208. Rows, joined parts, and scrolling to a place

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the behaviour registry

## Context

A rebuild of other kits' layouts from config alone fell short in one place after another: one block could not say its own width in a grid, parts could not be joined into one control, and a page could not scroll to a part or be told one had come into view.

## Decisions

- **The parent says what each child takes.** `columns` takes `spans` and `rowspans`, one for each child in order. `masonry` takes `pins`. No block reads a setting from a child.
- **The written order is the order.** There is no reverse, order, push or pull setting, at any width. A screen reader and the Tab key follow what is written (WCAG 1.3.2 and 2.4.3), as [0102](0102-places-and-room-that-differ-by-width-and-side.md) says.
- **Lines between items are the block's own.** `dividers` on `row` and `stack`. They are hidden from a screen reader.
- **Joined parts share their edges.** `row` look `joined`. Each part keeps its own label and name.
- **A block may break out of a container.** `container` `breakout` with `stack` look `breakout`.
- **A divider may carry words**, a thickness, dots, and a set length when it runs down.
- **Scrolling is a behaviour.** `scroll-to`, `watch-in-view` and `watch-width` draw nothing. `scroll-to-top` also goes to the end of a box. What scrolling starts always has a button too.
- **Sizes stay named steps.** Widths where a layout folds are the product's screen steps. Nobody types a width.

## Turned down

- **An arbitrary media query or a typed width.** It is a typed value, and nothing could check it.
- **Reading a page's headings to make a table of contents.** A behaviour makes no element and no words ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). The page draws both from one list.
