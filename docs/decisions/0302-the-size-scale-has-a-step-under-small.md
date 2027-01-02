# 0302. The size scale has a step under small

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config, the size scale. Components: atoms.

## Context

Many designs have captions and small labels at 12px beside small words at 14px. One small size cannot be both. 12px is the floor of [0030](0030-brands-set-their-own-type-sizes.md), so such words are allowed, and no step drew them.

## Decision

- **The size scale has a step `tiny` before `small`.** Every setting that takes a size takes it.
- **A brand sets it** with `--text-tiny`, `--tiny-tracking` and `--tiny-leading`.
- **Left out, it is as small:** the same size, spacing and lines.
- It is never under 12px unless the site allows small words, and it takes the colour floors small words take.

## Options weighed

- **A size setting on each atom that needs it.** Rejected: one step reaches them all, and a use names it as any step.

## Consequences

- No page that is drawn now changes.
- The brand stylesheet has one more class for each place the size scale is read.
