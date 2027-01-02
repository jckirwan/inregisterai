# 0338. A scroll box fades at a side that has more

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `scroll-box` atom.

## Context

`fade` showed that there is more below or above, never to the side.

## Decision

With `fade`, a box that scrolls sideways also fades at each side that has more, by a mask the block writes on itself. It is not drawn while the box holds the focus, so a focus ring is never faded, nor in forced colours.

## Consequences

- A box with `fade` that scrolls sideways now fades at its sides.
- The stylesheet does not grow. A server draws no side fade.
