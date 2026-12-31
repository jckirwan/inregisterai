# 0185. Panes and table columns are resized by the same behaviour

**Status:** Proposed, 2026-12-31. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours. Widens row 42 of [0165](0165-the-whole-list-of-behaviours.md)

## Context

Row 42 is "Change how two parts share their width". A splitter could not stack its parts, hold more than two, or go back to its start by key. A table column could not be sized at all.

## Decision

`resize-parts` does all of it. A second behaviour would be a second way.

- **More than two parts.** Each button sizes the part before it. The last part takes what is left. The limits keep the sum in bounds.
- **Stacked, with `down`.** The size is a share of the window's height, so it needs no height typed on the parts round it. Up and Down move the handle, and the part scrolls what does not fit, reachable by Tab.
- **A table column, with no `part`.** The button stands in the column's head. The size is a share of the table's width. 0 leaves the column as the table draws it.
- **Reset, by Enter and by a button.** A double press stays left out (row 36).
- **A drag is never the only way.** Each recipe has a button to make the part smaller and one to make it larger (WCAG 2.5.7).

Recipes: `three-panes`, `stacked-panes`, `resizable-head`.

## Weighed

- **A behaviour of its own for columns.** It would repeat the keys, the drag and the ARIA.
- **A height typed on the stack**, so a share could be of it. No typed length on a use.

## Stays refused

A panel dragged anywhere (row 43). A reset by double press alone (row 36).
