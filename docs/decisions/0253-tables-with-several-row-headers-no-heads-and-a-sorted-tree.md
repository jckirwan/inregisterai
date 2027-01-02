# 0253: a table may have several row headers, no column heads, and sort as a tree

**Status:** Proposed, 2027-01-02. Changes [0186](0186-tables-disclosures-and-file-lists.md) (a table with no headers is refused) and [0205](0205-tables-and-the-schedule-take-more-from-config.md) (rows of a tree are not sorted).
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** Components: the table and term-list atoms. State: the `sorted` and `grid-rows` operations.

## Context

A bordered list of names and values has two or more names in a row, and no column heads. A table could head a row by one column only, and had to have a head for every column, which a screen reader then read out. A sort knew nothing of a tree's depth, so rows left their parents.

## Decision

- `rowheadercolumns` lists the columns whose cells head each row.
- `columncount` gives the number of columns of a table with no column heads. This replaces the refusal in [0205](0205-tables-and-the-schedule-take-more-from-config.md) of a table with no column heads at all: row headers name every cell. It needs `rowheadercolumns`, so every cell is still named (WCAG 1.3.1). The check refuses a table with neither headers nor `headless`, as before (IR247).
- `sorted` and `grid-rows` take `level`, the field that says how deep a row is. Rows are then put in order among those under the same one.
- A new list of `levels` with the same rows, each with its `key`, in another order keeps what a person opened and shut.
- `term-list` takes `nameplace: fit`: each name only as wide as its words, its value straight after it. The block adds a hidden break after each pair, since no widths alone start every name on a new line.

## Consequences

A table with no column heads cannot have heads that stay, columns that stay, a sorted column, groups or the grid look. The check says so.
