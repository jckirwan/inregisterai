# 0114. The current item of a dark side has a mark of its own

**Status:** Accepted, 2026-12-26. Asked for in issue #375.
**Box:** UI config and brand: base UI config; Components: atoms (`region`, `stack`)

Adds to [0110](0110-a-side-bar-has-a-surface-of-its-own.md). It keeps [0024](0024-per-use-looks-are-named-steps.md): no colour on one use.

## Context

0110 gave the inverse surface a fill of its own for the current item, and left the mark out. There the mark is always drawn in the panel's words. Apps with a dark side bar mark the current page with a line in a bright colour of their own, or with a strong fill and no line.

## Decision

- **One brand setting, `--inverse-nav-current-mark`.** Left unset, the mark is the panel's words, as before. It is read where `--nav-current-mark` is, so a rail and an open side bar agree.
- **Something always shows the current page.** The mark must reach 3 on the item's fill, or on the panel when the brand sets no fill. `transparent` draws no mark, and then the fill must reach 3 on the panel. IR505 holds both.
- The weight of the words is not counted. A brand may set it to 400, and a link may have a weight of its own.

## Options weighed

- **Take `--nav-current-mark` on both surfaces.** One colour is seldom seen on a light and a dark surface, and sites that set it would change.
- **Let the mark go with no condition.** A faint fill and a slightly heavier word is easy to miss.

## Consequences

- A brand that does not set it draws as before.
- A section filled with the action wash does not take it, like the other inverse settings.
