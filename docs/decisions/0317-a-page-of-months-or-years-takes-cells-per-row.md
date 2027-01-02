# 0317. A page of months or years takes cells per row

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `day-grid` atom.

## Context

A year picker three to a row could not be built: each unit had one fixed number of cells in a row.

## Decision

`perrow` is 2, 3, 4 or 5 for months, quarters, years and decades. Left out, each unit keeps its own. The arrows, Home and End follow the rows as drawn.

## Consequences

- No grid that is drawn now changes.
- Days stay seven to a row.
