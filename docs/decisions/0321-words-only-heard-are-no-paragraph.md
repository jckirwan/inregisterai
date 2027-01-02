# 0321. Words only heard are no paragraph

**Status:** Proposed, 2027-01-02. Built in the `text` atom
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms
- Keeps: [0017](0017-accessibility-proved-by-tests.md)

## Context

`text` with `unseen` was read aloud and not drawn, and was still a paragraph. A screen reader met a paragraph that is nowhere on the page, and a page could not put hidden words beside others without one.

## Decision

- **With `unseen`, the words are no paragraph.** The element takes `role="none"`. The words are read as before, and still name what points at them.
- **It is not a setting.** No use of hidden words asks for a paragraph.
- **A role put on the words, such as by a behaviour, stands.**

## Consequences

A page that looked for a paragraph among hidden words no longer finds one.
