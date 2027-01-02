# 0091. A dark area keeps what is drawn in it readable

**Status:** Accepted, 2026-12-23, with the merge of #371. Asked for in issue [#350](https://github.com/jckirwan/inregisterai/issues/350). Changed in part by [0270](0270-a-button-may-keep-its-own-look-on-a-ground.md).
**Box:** UI config and brand: base UI config (the check at the door); Components: atoms (`stack`, `button`)

Adds to [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) and [0090](0090-a-section-filled-with-the-action-colour.md). Where they say a panel leaves success and warning words alone, this record replaces them.

## Context

A dark area (an inverse panel, a band, a stack filled with the action wash) points the brand's colours at a pair of its own. Measured in every sample brand, some things did not follow. A toned second button drew light words on its own light fill. Filled buttons, success and warning words, and the filled part of a meter could be lost on the dark fill.

## Decision

- **A second, quiet or text button keeps its own fill, so it keeps the page's tone.** The brand stylesheet keeps each tone under another name, out of reach of the areas.
- **Every button with a fill or an edge is ringed in the area's words, just inside its edge.** A brand holds edges against the page, not against a dark fill.
- **Success and warning words take the area's words colour**, as error words already did.
- **The track of a meter, a progress bar and a spinner is a faint share of the area's words**, so the filled part stands out from it.
- **The check refuses what a brand can still break (IR528):** a tone that cannot be read on the fill of the button that names it, and a see-through button fill that leaves words unreadable inside an inverse panel or a stack filled with the action wash.

No new brand setting and nothing new for a writer. A block of your own that swaps colours also sets `--ir-area-ring` and `--ir-area-words` ([guide](../brands.md#a-dark-area)).

## Options weighed

- **Swap the second button's fill with the rest.** It changes more of how the button looks, and loses its emphasis.
- **Refuse brands whose filled buttons are lost on the inverse panel.** All three sample brands would be refused, and most likely most sites.

## Consequences

- **The ring is a visible change on existing sites.** Its colour is the area's words. Its thickness is the brand's `--rule-width`, which rules and dividers share. A brand may make it thicker or thinner. At `0px` there is no ring, and a button's edge is then not held on a dark fill.
- Success and warning lose their colour in a dark area. A symbol or words must say what they mean, as WCAG 1.4.1 asks anyway.
- A data colour used as words is still not measured in a dark area (0047).
