# 0118. A cut cell shows its words when it is reached

**Status:** Proposed, 2026-12-26. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: atoms (`table`)

## Context

A table with a column of long names needs that column to keep its width. `widths` gives a column a named step, but a long word or an unbroken line still pushes it wider. `truncate` on a `text` cuts the words, and a person who can see then has no way to the rest. A `title` attribute answers a mouse only, not keys or touch. A tooltip on each cell needs a control in each cell, so a long table gets hundreds of Tab stops.

## Decision

1. `table` takes `cut`, a list of columns counted from 1, as `numeric` is. The text and links in those columns are one line that ends in an ellipsis. It needs `widths` (IR136).
2. The words are whole again in place, wrapped in the same column, so no other column moves:
   - while the cell, or anything in it, has focus;
   - in every cut cell while the box the table scrolls in has the keyboard's focus. That box is already the table's one Tab stop, so no stop is added;
   - in one cell when it is pressed, until the next press. A press on a link or a button in it is left alone, and so is one that ends a selection.
3. A screen reader always reads the whole words, and paper shows them.
4. `widths` takes two more words. `fit` is a column no wider than what is in it, such as one of tick boxes. `rest` has no width of its own. They are not steps of the scale, since a brand has no say in them. A `look: grid` has fixed columns, so it takes no `fit` (IR176).

## Consequences

- A table that uses none of this draws as before.
- Rows grow while the words are whole, and shrink after.
- Nothing on screen says a cell can be pressed. The ellipsis is the only sign. A name people must read in full belongs in a column that is not cut, or on a page the row links to.
