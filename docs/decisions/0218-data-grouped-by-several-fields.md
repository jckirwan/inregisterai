# 0218: data grouped by several fields, and a column menu from the keyboard

**Status:** Proposed, 2027-01-01. Changes [0205](0205-tables-and-the-schedule-take-more-from-config.md) (one row of groups over the column heads, and no key for a second control in a head).
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** state (named operations), with the table atom and the `grid-cells` behaviour.

## Decision

- `grouped-levels` groups a list by up to four fields into one flat list with a `level` on each row, a count and totals on each group row. The same list repeats a table's cells and is its `levels`.
- `column-groups` gives the runs of column groups from up to four fields of each column, and each column's names for `groupkeys`.
- A `groupkeys` entry may be a list of names, which draws a row of groups for each. With two or more rows, every column head and body cell lists its heads in `headers`. With one, nothing changes.
- `first-unread` gives the key of the first of the last so many items.
- A second control in a column head that opens something, or has `reveal`, is no Tab stop in a grid. Control with Enter on the head presses it. `reveal` shows it when its own head is pointed at or has focus, not the whole head row.

## Bounds

Four fields, twelve totals and four rows of groups. A group's name is cut to 64 letters in its key. Work grows with items times levels times totals. Totals never take `key`, `level`, `label`, `count` or `open`. The new operations are listed in `HOLDS` and `NAMES_A_FIELD`.
