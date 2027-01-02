# 0327. A brand may stand the required mark before the words

**Status:** Proposed, 2027-01-02. Built as `--required-mark-place`
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: brand settings

## Context

`field-label` takes `markplace`, but a field draws its own label and always put the required mark at its end.

## Decision

- **One brand setting.** `--required-mark-place` is `end` or `start`, for the label of every field, beside it or above it.
- **A brand, not a use.** A site marks its required fields one way.

## Consequences

A screen reader hears the same as before: the mark is never read, and the control says it is required.
