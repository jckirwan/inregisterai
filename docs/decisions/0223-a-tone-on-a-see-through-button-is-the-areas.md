# 0223. A tone on a button with no fill of its own takes the area's colour

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config: brand. Components: atoms

## Context

A button with a tone, such as accent or action, kept the page's colour on an inverse or filled area. Where the button has no fill of its own that colour sits straight on the area and can be too faint, and the check measured the wrong pair.

## Decision

Where a brand leaves the fill of an emphasis see-through, a tone on that button is drawn in the colour the area points it at: the inverse panel's accent, or the area's words. A brand that fills the button keeps the page's tone on its fill. The check measures the colour that is drawn.

## Consequences

Brands that fill every button get no new rules. In a brand with a see-through fill, a toned button in an area changes colour. A pointer over it still takes the hover colour, as before.
