# 0228. Direction and shares by screen, a list of blocks, and actions shown on hover

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms

## Context

Rebuilding layouts from config alone still fell short in a few places. A row could not turn into a column at a screen size. An item among twelfths could not be as wide as its words. A wall of pictures could not be read as a list. Actions in a corner could not wait for the pointer.

## Decisions

- **`row` takes `direction`**, `along` or `down`, by screen size. There is still no reverse, as [0208](0208-rows-parts-joined-and-scrolling-to-a-place.md) says.
- **`columns` `spans` takes `auto` and `grow`** in place of a number. A pattern that has either is drawn as wrapping lines, not twelve fixed columns. An offset is then room before the item.
- **`columns` and `masonry` take `list`.** The box and each block are given the list roles. Nothing is wrapped or moved. A block with a role of its own keeps it.
- **`row` and `stack` take `shown: hover`.** Only opacity changes, so what is there is still read and tabbed to. Focus in it, or something it opened, shows it. With no pointer to hover with it is always shown.

## Turned down

- **A typed breakpoint or gap.** Screens and space stay named steps.
