# 0301. A brand may draw a tick row as tall as its words

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config. Components: atoms.

## Context

The row of a checkbox, a radio or a switch is at least the brand's tap size, so its label is. Many designs draw the row as tall as its words, 14 to 20px, and stack rows closer than a tap size allows.

## Decision

- **A brand takes `--choice-row`**, `tap` or `words`. `tap` is the default and draws as before.
- **With `words`, the row is as tall as its box and its words.** An unseen part behind the row takes a press within 24px of height, the floor of [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md).
- It is the floor and not the brand's tap size, since a larger press area would lie over the next row sooner.
- A card, a chip, a swatch and a segment keep their own size.

## Options weighed

- **Rely on the spacing exception of 2.5.8 alone.** Rejected: a press would count only on the 16px row.
- **A setting on each use.** Rejected: it is how a brand draws every such row.

## Consequences

- A brand that does not ask gets not one byte more, and draws as before.
- Rows closer than 24px from middle to middle have press areas that meet. The WCAG gate measures the row and holds the spacing exception on the page.
