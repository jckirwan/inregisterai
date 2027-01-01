# 0207. A box takes a faint tint or a full data colour, and what is in it stays readable

**Status:** Proposed, 2027-01-01. Changes [0184](0184-sizes-windows-tabs-and-rings-by-named-steps.md): a box may also be filled with a data colour in full. Changed by [0215](0215-looks-for-steps-menus-ribbons-and-boxes.md): a framed icon is sized by `boxwidth` alone. Changed in part by [0275](0275-one-use-takes-more-named-looks.md).
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** UI config and brand: brand settings and floors; components: atoms

## Context

A rebuild of other kits' components could not fill a side bar with a very light colour of its own, fill a box with a data colour in full, draw a quiet button in the words' colour on a filled bar, or give one of several parts its own corner, edge or look.

## Decision

- **A faint wash.** The wash step `faint` keeps the page's words, muted words and tones. Where a page draws it, or a brand sets `--wash-faint`, each is held at 4.5 on it, and a field's and a tick's edge at 3.
- **Solid washes.** `success-solid`, `warning-solid`, `danger-solid`, `info-solid` and `secondary-solid`, each with its words at 4.5. A stack filled with one is an area as the action wash is.
- **A message's edge all round.** A card with a tone may draw it all round or dashed (`toneedge`).
- **A full data fill on a box.** `fill: data-1` to `data-8` on a stack and a card. It is an area as the action wash is: everything inside takes the colour's own words, and see-through buttons are checked on it (IR528). It is not a tint, so it is not a second way to draw one.
- **A clear button takes the area's words.** A button with `wash: clear` in a filled area or an inverse panel has the area's words colour, and a line rings it under a pointer. Its emphasis fill is not drawn there, so it is not measured there. A `match` that picks a wash is checked for the washes it can pick, not for all of them.
- **A symbol and a line are shapes.** A data colour on `icontone`, or on a divider's `tone`, is held at 3, not the 4.5 of words.
- **One part at a time.** A stack's side line may be on its start edge (`edge: start`). A stack that tints under a pointer takes `hoverwash`, a named wash, so it has no tint of its own. A framed icon takes `round` and `controlsize`. A quotation may drop its line. A button drawn as a field takes a field's `look`. A schedule may draw its events as tints (`tint`).
- **Two brand settings.** `--tree-selected-surface`, held at 4.5 for its words, and `--wash-edge-width`.

## What was weighed

- A side bar setting of its own would fill only a side bar. The faint wash also fills an empty state and a quiet row.
- A hover colour of any choice on a box would need every word inside checked against it. The row tint is already held.
- A new corner or shadow size is a step a site adds to the radius or shadow scale ([0127](0127-scale-steps-apis-and-maps-register-through-the-door.md)). A pixel on a use stays refused.
