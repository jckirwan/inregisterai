# 0328. An avatar may follow its size step

**Status:** Proposed, 2027-01-02. Built as `--avatar-fit`
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: brand settings

## Context

An avatar's `size` step grew its initials in a circle of one width. Its `boxwidth` steps are the ones cards are laid out with, so a site could not have five avatar sizes of its own.

## Decision

- **One brand setting.** `--avatar-fit` is how many times the size of its letters an avatar is wide. An avatar with a `size` step is then that wide and tall.
- **A named step, never a number on a use.** The steps are the type steps a site already has.
- **A width on a use still wins.**

## Consequences

The circles a site can have are its type steps times one number, so their ratios to each other are those of its type.
