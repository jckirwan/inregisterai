# 0184. One box's size, a tint, a window's place, a set of tabs and the focus ring are named steps

**Status:** Proposed, 2026-12-31. Follows [0024](0024-per-use-looks-are-named-steps.md), [0090](0090-a-section-filled-with-the-action-colour.md) and [0116](0116-an-underlined-row-of-tabs-and-a-solid-fill-have-settings-of-their-own.md). Changed by [0207](0207-fills-edges-and-words-on-a-fill.md): a box may also be filled with a data colour in full.

**Waits for:** the maintainer's merge of the change that builds it.

**Box:** UI config and brand: brand settings and floors; components: atoms

## Context

A rebuild of other kits' components could not give one panel, picture or avatar its own size, tint a box in the info, pale action or data colours, move a window, stand a set of tabs upright or set the focus ring.

## Decision

- **One extent scale.** `boxwidth` and `boxheight` name a step of it on a card, picture, avatar, scrolling area and placeholder. It does not change the brand's other boxes. A card's height is the least it is, so nothing is cut.
- **Tints.** The wash scale gains `info`, `pale` and `data-1` to `data-8`. Each has its words with a floor of 4.5. `washedge` draws the matching edge (`--wash-<step>-edge`); a brand's own edge is held at 3 against the page. A wash may be given to a card and a bar as well as a stack. A tag with a tone refuses a wash, which it never drew.
- **Windows.** `place: top` for a centred window, `height: fit` and `float` for one on a side, and `backdrop` (dim, solid, none). The page is out of reach whatever the backdrop.
- **Tabs and segments.** Looks `cards` and `outline`, `upright`, `equal`, and `raised` segments. Upright tabs say `aria-orientation` and move with the up and down arrows.
- **Focus ring.** `--focus-ring-width`, `--focus-ring-color` and `--focus-ring-softness`. A brand that sets them is held to at least 2px (IR558) and 3 to 1 on every surface (IR559). Unset, the ring is as before.

## What was weighed

- A typed width was refused ([0024](0024-per-use-looks-are-named-steps.md), IR125). A step a site adds to the extent scale does the job.
- A second tint setting beside `wash` would be two ways to fill a box.
- A ring floor on every brand, set or not, would change a brand whose ring is thinner than 2px today. So the floor holds what a brand sets.

## What stays refused

- A window that leaves the page behind it usable. It changes where focus may go, and is a separate question.
- A tone on a filled button (IR136).
