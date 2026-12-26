# 0042. A page backdrop built from brand colours, and a site's own step in the middle of a scale

**Status:** Accepted, 2026-12-13, with the merge of #136. Built for issue #132 under the maintainer's principle that a page backdrop is built from brand colours only and is off in print and in forced colours. One line is changed by [0049](0049-type-per-screen-and-a-backdrop-apart-from-the-frame.md): a plain page may have glows.
**Box:** UI config and brand: base UI config (the backdrop settings, button states), UI config registry (a site's own steps)

## Context

Rebuilding a real site from its rendered page under the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)) found two gaps in the brand layer ([#132](https://github.com/jckirwan/inregisterai/issues/132)).

- The page sat on soft radial glows. There was no setting for them, so they stayed in the site's own CSS, outside the system and outside the floors.
- The site measured type between two steps, such as 17px between body (15px) and lede. [0024](0024-per-use-looks-are-named-steps.md) lets a site add a step, but a step went on the end of the scale, where IR510 refused anything smaller than the largest step. So the value could not become a step at all.

The principle for both: deterministic enough that drift cannot happen, and flexible at the configuration level, so the right way is the easiest path.

## Decision

### The page backdrop

- **A brand may set up to three glows** behind the page: `--page-backdrop-1` to `--page-backdrop-3` for the colour, each with `-at` (where its middle sits) and `-size` (how far it reaches). They are optional and off (`transparent`) by default.
- **The product writes the gradient, the brand only its parts.** Each glow is one colour, usually a see-through brand colour (`color-mix(in srgb, var(--palette-name) 14%, transparent)`), fading to nothing at its edge. A glow that is not one colour the check can read, a place that is not a position, or a size that is not a size is refused (IR518, new). A gradient in a brand value stays refused (IR514).
- **The page frame draws it.** A page set to `full`, the default, has it; a page set to `plain` has no frame and no glows.
- **Every floor on the page holds where the glows are strongest.** The check lays every glow at full strength over the page colour and measures every floor that sits on the page against that too (IR505). This is the worst place on the page, so no word or edge anywhere on it is less readable.
- **Only a look.** It is not drawn in print, nor in forced colours, and carries no meaning.

### A site's own step in the middle of a scale

- **A step a site adds may be placed** straight after a step the scale has, with `after` in the site's `brands/scales.json`: `{ "size": { "steps": ["body-plus"], "after": { "body-plus": "body" } } }`. With no `after` it goes on the end, as before.
- **A ramp still grows.** IR510 holds the new step to the readable step before it and after it, in every brand. To make that hold, the ramp now skips a step it cannot read and holds the next one to the last it could, rather than starting again, and it reads a `calc()` that multiplies a length by a number (the default lede).
- **A product step keeps its place.** `after` may place only the site's own steps, and only after a step the scale has. Anything else is said when the definition is read (IR100), and the step goes on the end.
- **The name says where it sits.** Name a middle step after the one it follows, such as `body-plus` or `4-half`. A step name may now start with a number and carry hyphens in a block's attribute, as IR515 already allowed.

### Built alongside

- A divider and a tag take a `tone` step. Button hover and press are brand settings for every emphasis step, held by floors. Neither needs a record of its own: both follow 0007 and 0024.
- The check reads `color-mix(in srgb, ...)` as a colour, so a see-through brand colour written that way is measured, not warned about.

## Consequences

- A designed page backdrop can be matched brand by brand, and leaves the site's own CSS.
- A brand with glows is held a little tighter on the page: its floors must pass with the glows laid on. The sample's brand A keeps its glows faint for that reason.
- A measured value between two steps becomes a step with no change to blocks or pages, and every brand must set it (IR501).
- A step the ramp could not read used to hide a shrinking step after it; now it does not, so a brand that relied on that gap would be refused. No sample brand did.
- IR518 is a new code in the brands area.
