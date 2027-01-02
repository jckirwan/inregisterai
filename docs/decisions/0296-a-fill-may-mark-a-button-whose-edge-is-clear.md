# 0296. A fill may mark a button whose edge is clear

**Status:** Proposed, 2027-01-02. Changed in part by [0297](0297-a-buttons-fill-may-run-under-its-edge.md).
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config (readability floors). The check.

## Context

The check holds the edge colour of every button at 3 to 1 on the page (IR505). Many brands draw a filled button with a fully clear edge. The fill then stops inside the edge, and the edge only keeps the button as tall as an outlined one beside it. Such a brand was refused, though anyone can see the button.

WCAG 1.4.11 asks 3 to 1 of what a person needs to see to know a control is there. It does not ask for an edge. [0117](0117-looks-of-a-field-with-less-drawn.md) reads it the same way for a field.

## Decision

- **Where a button's edge is fully clear, its fill is held in the edge's place,** at the same 3 to 1, or 4.5 for a reader who asks for more contrast. Each kind and each state is held by its own fill: at rest, under a pointer and pressed.
- **The fill must be solid.** With a clear edge and a see-through fill nothing marks the button, and it is refused.
- **It is held where the button stands:** on the page, on a card and on a layer over the page, and where it was pressed, under the brand's press wash.
- **Any other edge is measured as before.** A pale or half clear edge is refused whatever the fill.

No least contrast changes. In a dark area a button keeps the ring of [0091](0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md), and on paper its edge is drawn in ink.

## Consequences

- A floor may name the fill that stands in for its edge, as `clear`.
- Every brand that passed still passes.
