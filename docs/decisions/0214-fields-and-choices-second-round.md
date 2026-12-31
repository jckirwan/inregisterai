# 0214. Fields and choices, the second round

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

Box: atoms, blocks and behaviours. Some things a form or a choice needs could not be said by config.

## Decision

- A drawn list takes `required`, `invalid`, `disabled` and `reason` on `pick-option`. A required one is held by a hidden input that stands for it, so the form is not sent and the words are said.
- `text-field` takes `round`, `slider` takes `tone`, `toggle-button` takes `weight`.
- `data-tree` says `picked` on `tick`, each with its key and words. The recipe `tree-tag-field` draws a tag for each.
- `colour-panel` has a part `wheel`, the hue as a ring.
- A new atom, `gradient-field`, holds the stops of a gradient. No other atom can draw a gradient from stops, and code cannot join atoms. The recipe `gradient-editor` joins it to a `colour-panel`.
- A new behaviour, `tell-pointed`, says the choice under the pointer or in focus. The recipe `noted-stars` uses it.
- The form recipes pass `values` on with their own event.

## Not built

- A store for a whole form. Shared state in `state/`, set by an action, is read by any form or part.
- A typed pattern for a date. `dateshows` and `datedisplay` name the formats.
