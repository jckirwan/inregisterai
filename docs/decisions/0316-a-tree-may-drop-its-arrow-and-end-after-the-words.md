# 0316. A tree may drop its arrow, and end a row after its words

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `data-tree` atom.

## Context

A file tree that shows folders by their symbols has no arrow. A tree of things to add or remove has its buttons right after the words. Neither could be built.

## Decision

- `arrow: none` draws no arrow before a branch. It needs `branchicon` and `openicon`, so an open branch and a closed one never look alike.
- `endplace: words` puts a row's end block after its words, not at the far end.

## Consequences

- No tree that is drawn now changes.
- `aria-expanded` is written as before.
