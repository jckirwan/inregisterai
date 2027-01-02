# 0252: records added up in a pivot table by a named operation

**Status:** Proposed, 2027-01-02. Builds on [0218](0218-data-grouped-by-several-fields.md) and answers the "other sums" that [0155](0155-a-total-of-one-field-for-each-group.md) left for a page to ask for.
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** state (named operations), with the `pivot-table` recipe.

## Context

`grouped-levels` adds fields up for each group and gives a group none of its records, so a group cannot be split by the values of another field. It only sums. `column-groups` needs one record for each column, and nothing made those records from data.

## Decision

- One more named operation, `pivot`. It takes records, up to six fields for the rows, up to two for the columns and up to four values. `part` asks for one list: rows (a tree, each with its cells), columns, the keys for a table's `groupkeys`, the runs for its `groups` slot, or the totals.
- A value is put together by a name from a closed list: sum, count, average, least or most. Never a formula ([0008](0008-pages-are-described.md)).
- The recipe `pivot-table` draws it with the table atom. It is not a default.

## Bounds

Six row fields, two column fields, four values and 200 columns. A name in a key is cut to 64 letters. Work grows with records times row levels, plus rows times columns, and counts toward a page's work.

## What it replaces

[0186](0186-tables-disclosures-and-file-lists.md) kept pivot tables refused, and [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) left them to a company's own block. Both lines are replaced: adding up is now a named operation, so no atom and no formula is needed.

## Weighed

- **Joining two lists as its own operation.** A page would then chain four operations to get one table, and each chain is a place to get it wrong.
- **Sums in the table atom.** An atom draws and does not work numbers out.
