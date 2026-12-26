# 0111. The action wash may run to a second colour

**Status:** Accepted, 2026-12-26, with the merge of #394. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** UI config and brand: base UI config (two settings of the action wash, its floors and IR534)

## Context

A hero panel, a row of summary tiles and the side of a sign-in page are often filled with a gradient. A brand value may not write one (IR514), and [0107](0107-words-over-a-picture-go-on-a-scrim.md) says no floor could be measured on one. So a tool drew a flat fill, or wrote CSS of its own.

[0042](0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md) already draws one gradient: the product writes it and the brand gives its parts. A wash can be drawn the same way, and a gradient the product writes can be measured.

## Decision

- Two optional settings. `--wash-action-end` is a second colour, unset by default. `--wash-action-direction` is `to bottom` (the default), `to right`, `to bottom right` or `to bottom left`.
- With a second colour, everything with `"wash": "action"` runs from `--wash-action` to it. The product writes the gradient, mixed in sRGB. No page or block changes.
- Both colours are solid, and the direction is one of the four (IR534, new).
- Every floor on the wash holds at both ends and at 99 points between them (IR505). The ends are not enough: red and green are darker in the middle than at either end. The problem names the worst point. That covers words, muted words, links, icons, field lines and button fills, which all take the wash's words colour ([0090](0090-a-section-filled-with-the-action-colour.md)). A see-through button fill and the fill of a toggle button under a pointer are measured at every point too (IR528, IR505).
- What draws a surface of its own inside, such as a field or a menu, takes the first colour, solid.
- Forced colours draw no gradient. On paper the wash is flat, as it was.

This replaces one sentence of 0107, "A gradient is refused in a brand value (IR514), and no floor could be measured on one", and the same claim in the brands guide, "A gradient is not a surface". A brand still writes no gradient, and IR514 still refuses one. A floor can now be measured on the one the product writes. The rest of 0107 stands.

## Consequences

- An existing definition draws and passes as before: the second colour is unset.
- One wash per brand. Two tiles with different pairs of colours cannot both be drawn.
- `to right` and the two slants do not turn round in a right-to-left language.
- Phones get the two values. A phone target may draw the first colour alone.
- A browser too old to mix a gradient in sRGB draws the flat wash.
