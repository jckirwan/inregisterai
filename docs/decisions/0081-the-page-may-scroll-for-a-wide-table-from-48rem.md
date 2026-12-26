# 0081. The page may scroll for a wide table, from 48rem up

**Status:** Accepted, 2026-12-23, with the merge of #363. Issue #357. Adds to [0078](0078-a-long-table-keeps-its-heads-tints-rows-and-gives-cells-room-by-side.md). Keeps [0017](0017-accessibility-proved-by-tests.md) (accessibility proved by tests)
**Box:** Components: atoms (table)

## Context

A page that is mainly its table is easier to use when the page itself scrolls both ways and the heads stop at the top of the window. 0078 kept a wide table in its own box, so that sideways scrolling was never lost and no page scrolled sideways.

A page that scrolls sideways does not reflow. WCAG 1.4.10 excepts the data table itself, not the rest of a page at 320px.

## Decision

- **`pagescroll`, with `stickyheads`, is opt-in.** The box then clips nothing, the page scrolls both ways, and the heads stop below a sticky bar and move with their columns.
- **Only from 48rem of width up.** Under that the box scrolls, as in 0078. A phone, and a desktop at 400% zoom, get a page that reflows. The width is fixed in the block, not a setting.
- **A plain table may say how it is sorted**, with `sortcolumn` and `direction`, the names the `grid-cells` behaviour reads. It stays a table, with the usual Tab order.
- **A row header may be a column other than the first**, with `rowheadercolumn`. The released `rowheader: true` stays for the first column. A card gives a setting one type, so one setting cannot take true or a column number. The check refuses both at once (IR136).
- **A field group with no frame is `look: bare`**, the name a card with no frame already has.
- **A head that explains itself is made from what there is**: the words and a `popover` in the head. No new setting, and no `title` attribute.

## Consequences

- Something round the table that clips or scrolls keeps the heads from the window. The card says so, and nothing checks it.
- A sticky bar stays at the top and moves sideways with the page, so part of the strip above the heads is bare once a person scrolls sideways. Holding it in place would need the whole page as wide as the table.
