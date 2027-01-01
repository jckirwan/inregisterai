# 0260. Page buttons take looks per use, and a tree branch may be a link

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours

## Context

Page buttons took their corner and edge from the brand alone, so one site could not have round outlined pages in one place and plain ones in another. A tree branch that is also a link was named by its fold button.

## Decision

- A list with the pages look takes `corner` (the radius scale), `pageframe` (an edge in the line colour) and `chosentone` (the current page filled). The pagination recipes pass them on, with `siblings` and `boundaries`.
- In `tree-keys`, a row that holds a link and a button that folds, drawn as its icon alone, is named by the link. Enter follows it. Space and the arrows fold. The recipe `tree-link-branch` is such a row.

## Consequences

A row whose folding button has words of its own is named by that button, as before.
