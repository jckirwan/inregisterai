# 0313. A tree's rows take steps

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: two settings. Components: the `data-tree` atom.

## Context

Trees rebuilt from other kits had words of another size, a smaller step in for each level, shorter rows and a chosen row of another weight.

## Decision

- `data-tree` takes `size` for its rows, `labelsize` for its label, `indent` for the step in of each level and `tap` for the least height of a row, never under 24px.
- A brand may set `--tree-selected-weight`. Under 600 the row would differ by its fill alone, so the check asks for `--tree-selected-mark` too (IR560).
- `--tree-selected-mark` is the colour of a bar down the start edge of a chosen row, at least 3:1 on the page, as a side navigation's mark is. It is a border, so forced colours keep it.
- The size of the arrow was a setting already: `iconsize`.

## Consequences

- No tree that is drawn now changes.
- A chosen row never rests on colour alone: it is heavier, or it has the bar.
