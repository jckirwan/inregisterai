# 0332. A button may show words beside its picture, and hold its arrow still

**Status:** Proposed, 2027-01-02. Built
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

A button with a picture drew no words, so a swatch and its name could not be one button. The arrow of a button that opens a box always turned over, so an arrow pointing to a submenu swung away from it.

## Decision

- **`showlabel`.** The label is drawn beside the picture, and is still the button's whole name.
- **`arrow: still`.** The arrow does not turn while the box is open.

## Consequences

Left out, both draw as before.
