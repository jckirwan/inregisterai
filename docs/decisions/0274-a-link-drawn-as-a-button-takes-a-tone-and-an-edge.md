# 0274. A link drawn as a button takes a tone and an edge colour

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (outside-link).

## Context

A `button` takes `tone` and `outline`. A link drawn as a button took neither, so a red link button had a black edge.

## Decision

- `outside-link` with the button look takes `outline`, and `tone` with the emphasis `secondary`, `quiet` or `text`, held as on `button` (IR136, IR528).

## Consequences

The two ways to draw a button take the same colours.
