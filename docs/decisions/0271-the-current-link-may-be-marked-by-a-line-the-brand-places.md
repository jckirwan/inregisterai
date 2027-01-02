# 0271. The current link may be marked by a line or bar the brand places

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (link, outside-link); UI config and brand: brand settings.

## Context

`currentmark` drew a line at the foot of the link's box and a bar over its start edge, at fixed widths. A link with no underline could not have a thin line a few pixels under its words. `outside-link` had no mark at all.

## Decision

- `currentmark` takes two more values: `underline`, a line under the words themselves, and `beside`, a bar before the link, outside it, so nothing moves.
- `--current-mark-width` and `--current-mark-offset` say how thick and how far. Both are brand settings. Unset, each mark looks as it did, and the new ones have a default.
- `outside-link` takes `current`, said as `aria-current="page"`, and `currentmark`.
- Forced colours draw a double underline, as for the other marks.

## Consequences

Two settings more for a brand, and none changes a brand that leaves them unset.
