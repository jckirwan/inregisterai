# 0024. A look set on one use is a named step from the brand

**Status:** Proposed, 2026-12-12
**Box:** UI config and brand: base UI config, UI config registry; Components: atoms, block registry

## Context

Today a block's look comes only from brand settings, the same for every use of that block. That was on purpose: it keeps drift out ([0007](0007-brand-is-a-setting.md)). But a real app converted to blocks (#36) could not express ordinary design: a large score number, a coloured status word, a colour per user, padding, a sticky bar, a quiet button next to a primary one, a cropped image, a clamped line of text. That fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)).

So one use of a block needs some looks of its own. The question is how to allow that without letting typed-in values back in, and without losing what the check can read: readability floors, every brand setting every value, and a page that is valid in one brand being valid in all of them.

A step-like setting already exists in a few places, each with its own names: `stack gap` is `small | regular | large`, `spacer size` adds `fill`, `text size` is `body | lede`, `heading` has a `display` switch, `button size` is `regular | small`. These are the seed of the idea, but each block chose its own names.

## Options weighed

### A. More block variants only

Keep looks out of pages. Every new need becomes a fixed variant on a block or a new block: `score-number`, `button-quiet`, `text-coloured`.

- For: the tightest. Nothing new for the check to learn.
- Against: it never ends. Every app brings variants no other app needs, each block names its steps its own way (as today), and per-user colours cannot be done at all. Pixel-perfect is out of reach, so teams hand-write CSS around the blocks, which is the drift this product exists to stop.

### B. A constrained escape hatch of raw values

Give blocks a `style` (or similar) setting that takes raw values, limited to a list of allowed properties, with a check rule that warns or refuses outside the list.

- For: the quickest route to any design.
- Against: the check cannot judge a raw value. It cannot tell whether `#7a7a7a` is readable on the surface behind it, and a typed-in `18px` does not follow a brand swap. Phones get nothing they can map. An AI tool will reach for the hatch first, because it is the shortest path, so it becomes the normal way to build. It reverses 0007.

### C. Named looks registered in the UI config registry

A customer registers a named look, such as `score-number` = large, heavy, tabular numbers, and a page writes `look: score-number`.

- For: one name for a repeated look, easy to find and reuse.
- Against on its own: a look is still made of something. Without scales underneath, each look carries raw values and has the problems of B one step removed. It works well on top of named steps, not instead of them.

### D. Named steps from brand scales (proposed)

A per-use setting takes only the **name of a step** on a brand scale, such as `size: display`, `gap: 4`, `tone: data-3`. The step names are the same in every brand; each brand gives every step its own value.

- For: the check still reads every look. Every step is a brand setting, so floors, "every brand sets every value" and brand swaps hold as they do today. A page that is valid in one brand is valid in all of them. Phones get each scale as a typed list.
- Against: it is real work: a scale mechanism, new settings in every brand, new floors, and moving today's per-block names onto shared scales. Some designs will still need a new step, and adding a step means every brand must set it.

## Decision (proposed)

- **A look set on one use is a named step, never a value.** A block setting that changes a look takes a step from one of the brand's scales. It never takes a length, a colour, a percentage, `var()`, `calc()` or any CSS.
- **Scales live in the base UI config.** Each scale has a name, an ordered list of steps, and the brand setting each step reads (`gap: 4` reads `--space-4`). The first scales are space, type size, weight, face, tone (with a data palette), radius, button emphasis and density. The customer may add a step to a scale in the UI config registry; every brand must then set it, and its floors must hold.
- **A card names the scale, not a list of its own.** A block setting is written `"gap?": "scale:space"`, the way an icon is written `string:icon`. The check works out the allowed steps from the scale, so a block cannot invent its own names. Today's own lists (`small | regular | large`) stay as aliases of steps and the formatter rewrites them.
- **Only blocks that opt in take a scale.** A block's card says which scales it takes. A text-like block takes size, weight, face and tone; a layout block takes space; a button takes emphasis.
- **A step may come from data, but only as a step.** A per-user colour binds `tone` to data whose shape is the tone scale, or to a helper that turns a stable id into a data step. A bound plain string is refused.
- **Colour pairs stay readable.** Every tone step that can be text has a floor against every surface it can sit on, and every step meant as a fill has a non-text floor. A brand that fails one is refused, as today.
- **Placement is blocks, not values.** Layering, sticky bars and badges on top of things are layout blocks with named places (`layer`, `bar` with `stick: top | bottom`). Nothing takes a raw position or a stacking number. The stacking order is fixed by the product.
- **Motion stays a brand setting.** Enter and exit motion are named steps timed by the brand's motion settings, and they stop for a person who asks for less motion. A drag gesture lives inside the block that needs it, always with a way to do the same thing without dragging.
- **Behaviour is not a look.** Settings such as image `fit: cover | contain`, text `align: start | center | end`, `clamp` in lines, `numbers: tabular` and `disabled` are fixed lists on the card. They change no colour or size, so they need no scale.
- **Repeated looks may get names later.** Option C, registered named looks built only from steps, can come after this, by its own record.

### What the check would refuse

- A typed-in look value in any block setting or page: a length, a colour, a percentage, `var()`, `calc()` or a CSS string where a step is expected. The fix lists the scale's steps.
- A card that gives a look setting its own list of values instead of naming a scale, or names a scale that does not exist.
- A card or page setting called `style`, `class` or `css`.
- A step a scale does not have, written or bound.
- A brand that does not set every step of every scale, or sets steps of a ramp out of order (a larger space step that is smaller than the one before).
- A tone or emphasis pair below its readability floor, in any brand.
- A density step whose control is smaller than the minimum target size (WCAG 2.5.8).
- A `disabled` block without the words that say why.
- Two sticky bars on the same edge of one page.

## Consequences

- Most designs from a real app can be matched with steps, and anything still missing is a gap in a scale, logged against 0019 and fixed in the brand layer.
- 0007 holds: a block still never carries a look of its own; one use only chooses which brand setting it reads.
- Every brand grows: new steps for space, type, weight, tone, a data palette and button emphasis, each set in every sample brand and held by floors.
- The check learns scales once, and every block that opts in is held by the same rules.
- Phones get each scale as a typed list, so a native app chooses steps the same way a page does.
- Per-use classes add to what a block paints, so the fix for frameworks that own the DOM (#35, painting onto an inner element) should land first or alongside.
- Image shaping (fit, ratio, round, size) applies to registered images too, so it is built with the Image atom of #22.
