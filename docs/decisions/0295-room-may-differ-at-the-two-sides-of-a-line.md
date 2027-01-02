# 0295. Room may differ at the two sides of a line

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: the space scale. Components: the `stack` atom.

Takes the place of the last line of [0102](0102-places-and-room-that-differ-by-width-and-side.md), which said that room that differs at the two sides of a line is not asked for yet. The rest of 0102 stays.

## Context

`paddingstart` and `paddingend` are the room above and below. Words under a tick box, or a list set in from what it belongs to, need room at the start of the line and none at the end. `paddinginline` gives both sides one step, so such words lost room at the end as well.

## Decision

- **`stack` takes `paddinginlinestart` and `paddinginlineend`**, each a step of the space scale. They win over `padding` and `paddinginline` on their side.
- They follow the reading direction, so they change sides in a language read from right to left.
- They take one step, not a step per screen, and only `stack` has them. Anything can be placed in a stack.

## Options weighed

- **Two steps in `paddinginline`**, such as `"4 0"`. Rejected for the reason in 0102: it reads like a step per screen.
- **The same on `card`, `row` and `region`.** Not asked for, and a stack does it.

## Consequences

- No page that is drawn now changes.
- The brand stylesheet has two more short classes for each space step, and the atoms' stylesheet has none.
