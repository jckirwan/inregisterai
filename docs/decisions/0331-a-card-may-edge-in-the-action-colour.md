# 0331. A card may edge in the action colour

**Status:** Proposed, 2027-01-02. Built
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

A card's `tone` drew its edge in the colour of a message. A quote or a panel set apart in the action colour could not be said.

## Decision

- **`tone` takes `action`.** The edge is in the action colour, down the start side or all round, as `toneedge` says.

## Consequences

Nothing else changes. Boxes that keep their parts' tones, such as a pale wash, were possible already.
