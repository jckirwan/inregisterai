# 0337. A busy sign may take a data colour

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `busy` atom.

## Context

A spinner in a chart's or a category's colour could not be built.

## Decision

`fill` is a data colour, in place of `tone`. The check already holds each data colour at 3:1 on what it stands on (IR513).

## Consequences

- No spinner that is drawn now changes.
- The stylesheet does not grow: the colour is written on the ring.
