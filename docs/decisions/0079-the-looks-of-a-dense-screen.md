# 0079. The looks of a dense screen

**Status:** Accepted, 2026-12-23, with the merge of #363. Issue #355. Adds to [0024](0024-per-use-looks-are-named-steps.md) (named steps). Keeps [0030](0030-brands-set-their-own-type-sizes.md) (the readability floors)
**Box:** UI config and brand. Components: atoms. State: derivations

## Context

A dense screen of filters and records could not be laid out closely enough. The space steps jump from 8px to 14px, 20px and 32px. A width started at the narrow step. A row had one gap for both directions.

## Decision

- **Four space steps between the others:** `1-5`, `2-5`, `3-5` and `4-5`. Each is half way between its neighbours unless the brand sets it, so a brand's own steps stay as they are and the order still holds.
- **Two widths under narrow:** `tiny` (6rem) and `short` (11rem). Where a brand's narrow step is smaller, they take that width, so no brand starts to fail.
- **`gapinline` and `gapblock` on `row` and `columns`**, steps of the space scale. Each beats `gap` for its direction.
- **`shape: row` on `placeholder`**, as tall as the brand's `--placeholder-height`, the row height unless it is set.
- **`face` on `text-field` and `number-field`**, for what is typed.
- **`struck` on `text`, only with `strucklabel`.** A line through words is not read out, so words from content are read before them. The check refuses one without the other (IR136), and the block strikes nothing with no words to say.
- **`dashed` on `badge`**, by the name a button already uses.
- **`read-number` takes `currency`.** A currency code reads that currency's sign as the page's language writes it. `any` reads any currency symbol. A minus may come before or after the sign. Left out, a sign does not read, as before.

## Not decided here

*[0082](0082-a-site-may-choose-words-under-12px.md) replaces this section's line on 12px: a site may now choose words under 12px.*

**A size of words under `small` is not added.** [0030](0030-brands-set-their-own-type-sizes.md) keeps small words at 12px or more, and no step under small. Words at 10px or 11px need a new record that replaces that part of 0030.

## Consequences

- Nothing set draws as before.
- The brand stylesheet grows by the classes of the new steps.
- A brand that changes a space step moves the step between, unless it sets that one too.
