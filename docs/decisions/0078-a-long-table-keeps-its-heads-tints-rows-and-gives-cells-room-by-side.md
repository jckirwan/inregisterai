# 0078. A long table keeps its heads, tints rows and gives cells room by side

**Status:** Accepted, 2026-12-23, with the merge of #363. Issue #354. Keeps [0005](0005-one-door-guarded-by-the-check.md) (one door) and [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) (only atoms are coded)
**Box:** Components: atoms (table). UI config and brand

## Context

A long table of records lost its column heads as the page scrolled, could not mark a row, and took one step for the room on every side of a cell.

A box that scrolls sideways is also the box a sticky head sticks to. So a head cannot both stop at the top of the page and sit in a table that scrolls sideways. No stylesheet rule gets past that.

## Decision

- **`stickyheads` keeps the heads in view in one of two ways**, and the table picks by watching its own width.
  - While it fits its room, the box clips nothing and the heads stop at the top of the page, below a sticky bar.
  - While it is wider, the box scrolls both ways, is no taller than the screen between the bars, and the heads stop at the top of the box. Sideways scrolling is never lost. On a phone the heads therefore hold while the rows scroll inside the box, not while the page scrolls past it.
- **A focused control is scrolled clear of the heads** (WCAG 2.4.11), in both ways.
- **The grid look refuses it** (IR136). Its rules are drawn on rows and under the whole header, and do not travel with a head.
- **`rowtones` gives each row a tone**: `muted`, `warning`, `danger`, `chosen` or none. It takes one item for each row in order, a tone or the row's own record, whose `tone` is read. So a page gives it the list its cells are made from.
- **A tint is a share of one of the brand's own colours** (`--row-tint`, `--row-hover-tint`), see-through, so it lies on a page, a card or an inverse panel. A brand adds no colour for it.
- **The check holds words and data marks on each tint**, over the page, raised and overlay surfaces. It does so only where some table asks for tints or hover, so a brand is not refused for a look no page draws.
- **A strong band shows no tint and no hover.** Its words have only the room the button pair holds, so a tint would put them under 4.5.
- **Colour is never the only cue** (WCAG 1.4.1). The card says a cell must say what the tint means. The check cannot read that.
- **`rowhover` is opt-in.** A tinted row keeps its tint.
- **`paddinginline` and `paddingblock`** go over `padding`. A close cell is `paddinginline: 1` with `paddingblock: "1-5"` (0079), so there is no setting or brand setting for it.

## Consequences

- Sample brand b sets both tints to 3%: its action and data colours have little room on its yellow page.
- A brand whose muted or action words only just pass on its surface is refused the first time a page tints a row, and sets a weaker tint.
- A head that stays is drawn on the page's surface. In a card on a raised surface of another colour it shows the page's.
- A sorted or filtered list should be worked out once, above the table, and given to both its cells and `rowtones`.
