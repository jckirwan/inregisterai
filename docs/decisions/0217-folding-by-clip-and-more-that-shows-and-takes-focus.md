# 0217. Folding by clip, and more that shows, moves and takes focus

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
- Changes: [0201](0201-motion-focus-timing-and-showing-parts.md)

## Context

A few things about showing, moving and focus were left part done: a box bound open at load could stay unseen, a disclosure animated its height, and some moves needed code a site may not write.

## Decision

- A box placed by `anchor-position` asks the browser whether it is shown, and does not only remember that it asked. One open as the page is first drawn is placed once more a frame later.
- A disclosure is uncovered by its clip. Its height is not animated, so what follows takes its place at once. One with a rank is uncovered as a person presses it open, and shuts at once.
- `stack` and `row` take `react: ring`, the ring a card has.
- `button` takes `motion: burger`: three lines in place of the icon, that turn into a cross.
- `slide-mark` on segments takes the place of the chosen segment's fill.
- `tilt` takes `depth`. No light is drawn with it. The pointer alone moves it, never the device.
- `dialog-role` takes `alert`, `title` and `describedby`. The recipe `ask-notice` is a note in a corner that waits for an answer. It takes focus to the answer that changes nothing, and gives it back.
- The recipe `action-chip` is two buttons that are one Tab stop.
- The pane recipes take their starting sizes and limits from the use.
- `disclose` takes `fromfocus`. A slim bar on a `scroll-box` is its `scrollbar: thin`, so it takes no thickness of its own.

## What holds

- Nothing moves for a person who asked for less motion.
- A note that waits for an answer never goes by itself.

## Not decided

A site's own named screens. Screen steps are media queries made when the stylesheet is built, so a name of a site's own needs the stylesheet built again, or rewritten, for that definition, and the check, the loader and the drawer told of the names. That is a decision of its own.
