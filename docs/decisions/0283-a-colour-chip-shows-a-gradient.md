# 0283. A colour chip shows a gradient

**Status:** Proposed, 2027-01-02. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms.

## Context

`gradient-field` picks the colour stops of a gradient. Nothing else could show one: a chip showed a single colour, so a ready gradient to pick, or what stands beside the button that opens the field, could not be drawn.

## Decision

- **`colour-area` with shape `chip` takes `stops`**, each a colour and how far along it is, in the shape `gradient-field` raises them.
- The colours are read as colours and written again, so nothing else in them reaches the page's styles. Fewer than two are no gradient.
- The chip is still a picture with a name. Where it is pressed, the press belongs to what holds it, such as a radio with look `swatch`.
