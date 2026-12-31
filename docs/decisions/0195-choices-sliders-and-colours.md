# 0195: Choices, sliders and colours say more from config

**Status:** Proposed, 2027-01-01 Changed by [0214](0214-fields-and-choices-second-round.md): the colour panel is a recipe, and a hue ring and gradient stops are built.
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

Rebuilding the choice and colour parts of other kits from config fell short in many places: a choice could not be a chip, a swatch or a symbol; a slider could not be reversed or filled from another value; and a colour could only be picked in the browser's own control.

## Decision

- A radio and a checkbox take looks (card, chip, and for a radio swatch and outline), a place for the box, a symbol in its place (`markicon`), and a chosen tone. A radio's symbols can fill up to the chosen one and can be halves. Each half is at least 24px wide. A chosen one is always told by a shape or an edge as well as by colour.
- A switch takes words in its track, a symbol on its knob and two more ways to draw the knob.
- What Enter does (`onenter`) is a closed choice: a box may ignore it, a switch may send its form.
- A choice that is off is left out of its form, as a native disabled box is.
- A colour panel holds the area, the sliders, the typed value, the screen's eye dropper and ready swatches. 0214 builds it as a recipe over the atom `colour-area`, with the eye dropper of `colour-field`, which stays the browser's own control.

## Colours from data

Record 0101 stands: no setting takes a colour, and a colour that is a fact about a thing is shown as a picture. A colour picker is different: the colour is the value it holds, as `colour-field` already draws it. `colour-area` draws only its value and its ready choices, reads them as numbers and writes them itself, so no other words reach a style. Each ready choice has a name, and the chosen one has a ring and a tick.

## Consequences

- There is one more atom to keep.
- A colour wheel and gradient stops are not atoms. A hue slider does what the wheel does, and stops are a composition of panels and sliders.
