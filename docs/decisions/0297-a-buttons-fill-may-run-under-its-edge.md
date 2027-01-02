# 0297. A button's fill may run under its edge

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config (button settings, readability floors). The check.

## Context

A button's fill always stopped inside its edge. With a clear edge that leaves a ring one line wide where the page shows, so the button looks smaller than it is. Some brands want that ring. Others want the fill out to the outside, and had no way to ask: an edge with no width changes the button's size.

## Decision

- **`--button-fill-box` says where a button's fill stops.** `padding-box`, the default, stops it inside the edge, as before. `border-box` runs it under the edge. It holds for every kind and state of button, and for a link drawn as one.
- **An edge is measured as it is seen.** Where the fill runs under a half clear edge and is solid, the floor reads the edge laid over the fill. This replaces, for that case alone, the line of [0296](0296-a-fill-may-mark-a-button-whose-edge-is-clear.md) that refuses a half clear edge whatever the fill. A fully clear edge is still held by its fill, which must be solid.

No least contrast changes. A toggle button's fill already ran under its edge, and stays so.

## Consequences

- No drawn button changes until a brand sets it.
- The stylesheet has no new selector: one setting is read where the edge is drawn, and the class that did it before is gone.
