# 0213. Long rows mount only what is near

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

Every row of a long list, table or tree was made. Skipping rows with `skip-offscreen` (0197) lets the browser skip drawing rows, but each one is still created and kept up to date.

## Decision

- A repeated node can say `window`. The page drawer then mounts only the rows near the scroll place, kept by their key. A node without it pays nothing. `data-tree` has a `longrows` setting that does the same for its own rows. The code that does this loads when a list first asks for it, and until it is here the first rows are drawn. A server has it at once.
- Always mounted: the first and last row, the focused row with those around it, the Tab stop, the selected and current rows, and the rows `current` names. So the arrows, Home, End and Page keys land on rows that are there. Typing looks in the data, by `words`.
- A screen reader hears the true count and place: `aria-setsize` and `aria-posinset` on list rows, `aria-rowcount` and `aria-rowindex` in a table. The tree already says them for each level.
- The room of rows left out is a margin, or in a table an empty hidden row. Heights are measured, so rows may differ.
- A server draws the first 30 rows.
- Printing mounts every row while the print view is open.

## What it does not do

- Find in page, and a screen reader's own reading cursor, reach only the rows on the page. A list that must be searched that way does not ask for this.
- A row that leaves the page loses what only it held, such as typed words. Keep that in data or page state.
- Filter and sort the data, not the rows on the page.
- A table with `spans`, `detail` or `levels`, and a tree in columns, are not covered.
- The repeated block is one whole row. In a table it fills every column.
