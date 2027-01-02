# 0300. A brand may keep a field frame's height round its buttons and parts

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config. Components: atoms.

Takes the place of one line of [0179](0179-a-fuller-calendar-and-a-field-of-parts.md), that each part of a date is as large as the brand's tap size, and only where a brand asks. The rest of 0179 stays.

## Context

A button or a part of a date in a field's frame is as large as the brand's tap size. Where that size is the field's height, the frame is the tap size and its two edges, so such a field is taller than the one above it.

## Decision

- **A brand takes `--field-parts`**, `full` or `inside`. `full` is the default and draws as before.
- **With `inside`, a button or a part in the frame gives up the frame's edges**: it is as tall as the tap size or the field's height, the less, less both edges.
- **It is never under 24px**, the floor of [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md). A field under 24px and its edges grows as before.
- A button in `inside` also gives up its room above and below, so that room does not hold it taller than its words.
- A button in a window opened from the frame, and two buttons stacked in a column, are not changed.

- **A brand may give each part of a date a width of its own,** `--segment-width`, never under 24px. Unset, it is the tap size.

## Options weighed

- **Do it for every brand.** Rejected: it changes what is drawn now.
- **Keep the target its size and let it reach over the edge.** Rejected: more rules for the same press, which the frame's own edge would cover in part.

## Consequences

- A brand that does not ask gets not one byte more in its stylesheet, and draws as before.
- A button in a frame may be smaller than the brand's tap size by the two edges. It still passes WCAG 2.2 AA 2.5.8.
