# 0118. A cut cell shows its words when it is reached

**Status:** Proposed, 2026-12-26. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: atoms (`table`)

## Context

A table with a column of long names needs that column to keep its width. `widths` gives a column a named step, but a long word or an unbroken line still pushes it wider. `truncate` on a `text` cuts the words, and a person who can see then has no way to the rest. A `title` attribute answers a mouse only, not keys or touch. A tooltip recipe on each cell needs a control in each cell, so a long table gets hundreds of Tab stops.

## Decision

1. `table` takes `cut`, a list of columns counted from 1, as `numeric` is. The text and links in those columns are one line that ends in an ellipsis. It needs `widths` (IR136).
2. The full words show in a note over the page, drawn as a tooltip's note is. No row changes height, so nothing moves under a press. The note shows:
   - when a mouse rests on the cell, words or link, after the brand's `--tip-wait`;
   - at once when the keyboard is on the cell or on a control in it;
   - when a finger or a pen touches the words.
3. It stays while the pointer is on the cell or the note, or the focus is in the cell. Escape or a press elsewhere puts it away (WCAG 1.4.13). Shown for the keyboard, it lets a press through to what is under it.
4. A cut cell with no control in it cannot take focus by itself. The table gets one Tab stop for all such cells, made when the keyboard reaches the table's box and only if something is cut. Up and Down go from one to the next.
5. On a touch screen a link is not cut. A touch follows a link, so it could not also show its words. It wraps in its column. A touch screen here is one whose main pointer cannot hover. On a laptop with both, the link is cut and its mouse or keys show the words.
6. A screen reader always reads the whole words from the cell and passes the note over. Paper shows them whole.
7. `widths` takes two more words. `fit` is a column no wider than what is in it, such as one of tick boxes. `rest` has no width of its own. They are not steps of the scale, since a brand has no say in them. A `look: grid` has fixed columns, so it takes no `fit` (IR176).

## Consequences

- A table that uses none of this draws as before.
- The first way tried made the cell whole in place while it had focus. The next press moved focus, the rows shrank before the release, and the click was lost. So the layout never changes.
- A long table gets one more Tab stop, not one for each row.
- The note is over the row above, or below where there is no room. It goes when the pointer or the focus leaves.
- On a touch screen a row with a long link is taller than its neighbours.
