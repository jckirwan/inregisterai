# 0030. Brands set their own type sizes, held by readability floors

**Status:** Accepted, 2026-12-13. Partly replaced by [0082](0082-a-site-may-choose-words-under-12px.md): a site that says so, with a reason, may have words under 12px and is warned
**Box:** UI config and brand: base UI config (the size scale), UI config registry

## Context

[0024](0024-per-use-looks-are-named-steps.md) let each brand set its own space. It did not say the same for type. `--text-body` (15px) and `--text-small` (13px) were shared, so no brand could change them, and `rich-text` and `list` were always body size. A design with 12, 14, 16, 18, 20, 24, 48 and 60px text could not be matched ([#79](https://github.com/jckirwan/inregisterai/issues/79), [0019](0019-the-pixel-perfect-bar.md)).

## Decision

- **Every type step is a brand setting,** as space is in 0024: `small`, `body`, `lede`, `title`, `heading`, `display` and `figure`, read from `--text-small`, `--text-body`, `--text-lede`, `--text-title`, `--heading-size`, `--display-size` and `--text-figure`. `--text-small` and `--text-body` move from `shared.css` to the brand settings, with today's values as defaults. The step names stay the same in every brand.
- **A customer may add a type step** in the UI config registry, as 0024 allows for any scale. Every brand must then set it, and its floors must hold.
- **Blocks that hold running words take the step.** `rich-text` and `list` take `size` from the size scale, as `text` does. With no step they stay body size.
- **The readability floors still hold,** in every brand:
  - **Body text is at least 14px** (IR512).
  - **Small text is at least 12px** (IR512). Since the steps never shrink as they go up (IR510), no step is smaller than small.
  - **Contrast.** Every text colour is readable at 4.5 to 1 at every size (IR505). There is no lower bar for large text: a brand can make any step any size, so the check does not lean on size to pass a colour.
  - **A floored size must be readable by the check:** px or rem, or `clamp()` whose first value is one. Anything else, such as a `calc()`, is refused for body and small (IR512). Other steps may use any length, and the ramp skips what it cannot read.
  - **Line length.** WCAG 2.2 AA sets no line length (1.4.8 is AAA), so it is not a brand floor. The product keeps a paragraph of `text` to at most 70 characters wide, fixed in the block, not a setting.
- The floors live in the check, not in the definition, so no definition can lower them.

## Consequences

- A design's type ramp can be matched brand by brand, with no change to blocks or pages.
- The sample brands look the same: they keep 13px, 15px and every other value they had.
- Phones get every type step per brand, as they get space.
- A brand that picks a very large body size is still held to the ramp, so small, lede and the rest must move with it.
