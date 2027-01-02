# 0313. A tree's rows take steps

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: one setting. Components: the `data-tree` atom.

## Context

Trees rebuilt from other kits had words of another size, a smaller step in for each level, shorter rows and a chosen row of another weight.

## Decision

- `data-tree` takes `size` for its rows, `labelsize` for its label, `indent` for the step in of each level and `tap` for the least height of a row, never under 24px.
- A brand may set `--tree-selected-weight`.
- The size of the arrow was a setting already: `iconsize`.

## Consequences

- No tree that is drawn now changes.
- The chosen row keeps its fill, so it does not rest on weight alone.
