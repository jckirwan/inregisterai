# 0197. Lists, toolbars and scrolling boxes say more and take more keys

**Status:** Proposed, 2027-01-01. Widens [0165](0165-the-whole-list-of-behaviours.md). Changed by [0213](0213-long-rows-mount-only-what-is-near.md) and, for a double press, by [0255](0255-a-tree-renames-tags-and-takes-branches.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the behaviour registry.

## Context

Rebuilding other kits' lists, search lists, toolbars and long lists from config alone fell short in many small places.

## Decision

- **One behaviour is new, and two take more.** `grid-list` makes rows with their own controls one Tab stop. `skip-offscreen` with `rows` skips drawing the rows of a long list that are off screen. `scroll-strip` with `box` scrolls a box by a press.
- **The rest are settings and reads on what exists.** Card kinds `alert` and `log`; `decorative` on a divider; rows, hints and rules on an option; a named group in a select; a combobox whose field is a button; arrows between separate Tab stops; a scroll box that is a Tab stop only when needed.
- **A single key may be a shortcut only inside a part that has focus.** It is never heard from the rest of the page (WCAG 2.1.4).
- **A disabled item is still reached** where it is the only way to reach it. It is passed over only where every item keeps its own Tab stop. Moving onto one raises nothing.
- **Long lists keep every row in the page.** A row off screen is not drawn, but find in page, the keyboard and a screen reader still reach it. Rows of a table are always drawn.

## Turned down

- **Mounting only the rows in view.** Find in page and a screen reader would lose the rest.
- **The tooltip role on a box a press opens.** A tooltip comes on hover and focus. A box a press opens is a dialog or a status.
- **A menu as the popup of a combobox.** The pattern allows a list, a grid, a tree or a dialog.
- **A radio that a second press lets go.** A radio cannot be unticked. A pressed button says the same thing truly.
- **A scroll bar the product draws.** The browser's own bar is kept, with settings for its width and when it is seen.
- **Editing that needs a double press.** One press, or Enter, opens an editor already.
