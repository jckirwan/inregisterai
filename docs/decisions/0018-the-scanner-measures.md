# 0018. The scanner measures drift; it is not the product

**Status:** Accepted, 2026-12-10
**Box:** None: outside the three layers, by design

## Context

Teams need numbers for the drift they already have, and some will want to see it before trying anything else.

## Decision

- The scanner (`packages/scan`, published as `@inregisterai/scan`) reads any React codebase and reports drift: hand-rolled controls, typed-in colours and words, hand-written calls, likely copies and accessibility gaps.
- Its core knows nothing of InRegisterAi. What "shared" means in a codebase is configuration and presets.
- It is not an advert. No finding or report pitches the product. Under the generic preset the product appears only as a small credit in the report footer.

## Consequences

- Scanner work is weighed against the three layers like any other. It serves adoption and proof of the problem; it does not move a box.
- Findings name what to use instead in the scanned codebase's own terms.
