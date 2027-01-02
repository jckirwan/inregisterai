# 0254: in a grid, a window over a cell keeps its keys, and arrows do not open anything

**Status:** Proposed, 2027-01-02. Adds to [0218](0218-data-grouped-by-several-fields.md) (a column menu from the keyboard).
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** Components: the `grid-cells` behaviour.

## Context

The arrows in a menu open over a column head moved the grid, so its items could not be reached. A menu button that is the only control of a cell opened on Down, so a person could not pass it.

## Decision

- While focus is in a menu, list box, dialog or other window its cell holds, the grid takes no key.
- A key something inside a cell has already taken, such as the arrows of a resize handle, is not the grid's too.
- The arrows on a button that opens something move the grid while it is shut. Enter or Space opens it, as a press does.

## Consequences

In a grid, Down on a menu button no longer opens its menu. Outside a grid it still does.
