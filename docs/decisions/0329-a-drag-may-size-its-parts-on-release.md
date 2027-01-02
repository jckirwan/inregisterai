# 0329. A drag may size its parts on release

**Status:** Proposed, 2027-01-02. Built as `onrelease` on `resize-parts`
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

`resize-parts` redraws the parts for each step of the pointer. Where a part is costly to draw, a site wants only the handle to move until it is let go.

## Decision

- **`onrelease`.** A drag moves the button alone. The parts take the size when it is let go, and a cancelled drag leaves them as they were.
- **The separator stays true.** Its value is the size the parts have, so it changes when they do.
- **Keys are unchanged.** Each arrow, Home, End and Enter sizes at once.

## Consequences

Left out, a drag draws as before.
