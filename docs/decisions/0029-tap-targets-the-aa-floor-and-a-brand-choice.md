# 0029. Tap targets: the AA floor for the product, the size a brand choice

**Status:** Accepted, 2026-12-13. Extended by [0038](0038-a-tap-size-for-one-use.md) (Proposed): one use of a pressed block may name a step of a `tap` scale, each step a brand setting held to the same 24px floor
**Box:** UI config and brand: base UI config (the tap size setting); Components: atoms (the WCAG 2.2 AA gate)

## Context

`--tap-min`, the least size of anything a person presses, was a shared setting of 44px. A brand could not change it. A design with 38px pill buttons could not be matched, which fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md), [#80](https://github.com/jckirwan/inregisterai/issues/80)).

The product promises WCAG 2.2 Level AA ([0017](0017-accessibility-proved-by-tests.md)). At AA, success criterion 2.5.8 asks for a target of at least 24 by 24 CSS pixels, or enough space around a smaller one that a 24px circle centred on it touches no other target. 44px is the AAA size (2.5.5). So the shared 44px held every brand to a level the product does not promise.

## Decision

- **The product floor is WCAG 2.2 AA 2.5.8:** a target is at least 24 by 24 CSS pixels, or passes by the spacing exception.
- **Each brand picks its own target size** at or above the floor. `--tap-min` moves from `shared.css` to the brand settings, with 44px as the default. The sample brands keep 44px.
- **The check proves the floor.** A brand whose `--tap-min` is under 24px is refused, as is one written so the check cannot read it, such as a `calc()` (IR512). The floor lives in the check, not in the definition, so no definition can lower it. The compact density step keeps its own 24px floor (IR512, from [0024](0024-per-use-looks-are-named-steps.md)), and the regular control height reads `--tap-min`, so it follows.
- **The WCAG gate proves it on the page, including the spacing exception.** `bun run a11y` measures every target in every brand at the brand's own size, and again with `--tap-min` forced to 24px, so a brand that picks the floor is proved before any brand does. A target under 24px passes only when the 24px circle round it touches no other target, or when it is a link inside a sentence (the inline exception).
- **A block sizes a control from `--tap-min`, never from a number,** so it holds in every brand.

## Consequences

- A design with smaller controls can be matched in its own brand, with no change to blocks.
- A brand under 44px no longer meets AAA 2.5.5. The product never promised AAA, and the docs say the sample's 44px is the AAA size.
- The spacing exception needs layout, so only the gate can prove it. The check holds the setting; the gate holds the page.
- [0017](0017-accessibility-proved-by-tests.md) still stands: this names the floor its tests prove for target size.
