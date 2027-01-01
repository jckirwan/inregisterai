# 0214. Fields and choices, the second round

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Changes:** [0195](0195-choices-sliders-and-colours.md) (the colour panel is a recipe, and a hue ring and gradient stops are built).

## Context

Box: atoms, blocks and behaviours. Some things a form or a choice needs could not be said by config.

## Decision

- A drawn list takes `required`, `invalid`, `disabled` and `reason` on `pick-option`. A required one is held by a hidden input that stands for it, so the form is not sent and the words are said.
- `text-field` takes `round`, `slider` takes `tone`, `toggle-button` takes `weight`.
- `data-tree` says `picked` on `tick`, each with its key and words. The recipe `tree-tag-field` draws a tag for each.
- The colour panel of 0195 drew buttons and inputs of its own, which 0053 and 0068 forbid. It is now the atom `colour-area` and the recipe `colour-panel`. `colour-area` keeps one slider, shaped as a square, a ring of hues or a strip for one channel, or shows a chip of the colour. The recipe joins it to a `text-field`, `colour-field` (the browser's own control, with its screen picker) and radios for ready colours. The hue ring is here only: the `dial` has no ring of hues.
- A new atom, `gradient-field`, holds the stops of a gradient on one track. Each stop is a slider with the keyboard; a press on the track moves the stop in hand, so nothing needs a drag. No other atom can draw a gradient from stops. The recipe `gradient-editor` joins it to buttons that add and remove a stop and to `colour-area`.
- `colour-area` and `gradient-field` send nothing with a form, since they draw no input. In the recipes a `text-field` sends the value.
- A new behaviour, `tell-pointed`, says the choice under the pointer or in focus. The recipe `noted-stars` uses it.
- The form recipes pass `values` on with their own event.

## Not built

- A store for a whole form. Shared state in `state/`, set by an action, is read by any form or part.
- A typed pattern for a date. `dateshows` and `datedisplay` name the formats.
