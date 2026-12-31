# 0192. A field says its name once, holds more in its edge, and a set is off or asked for as one

**Status:** Proposed, 2027-01-01. Widens [0172](0172-every-field-may-hold-things-in-its-edge-and-a-set-has-one-error.md) and [0179](0179-a-fuller-calendar-and-a-field-of-parts.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms

## Context

A field named by a `field-label` beside it was named twice. A field of typed parts had no label of its own and nothing in its edge. A set of checkboxes could not ask for one of them, and a set of controls could not be off with one reason.

## Decision

- A `text-field` with `labelunseen` stands its own label down where a `field-label` for it is on the page.
- A field's own label may sit `within` its box. Fields take a `description` between label and box, and `endlook` (`ruled`, `column`) for what stands at their ends.
- `segment-field` takes `label`, `labelplace`, the slots `start` and `end`, `endsnamed` and `divider`.
- `text-field` takes `characters` from a closed list, and `iconsize` and `icontone` for its arrow. `text-area` takes `slotplace: around`.
- `field-label` takes `markplace`. `field-hint` and `field-error` take `size`, and `field-error` takes `iconunseen` and `atsend`: its words, or the browser's, after a send, in place of the bubble.
- `field-group` takes `disabled` with one `reason` for every control in it, each tied to it. A control in it needs no reason of its own (IR215).
- A required set of checkboxes is allowed with `invalid` words, which the browser says while none is ticked. This changes IR328.
- A brand may add a soft ring, red typed words and a tint for a disabled field (`--field-wrong-ring`, `--field-wrong-words`, `--field-disabled-tint`). Unset, nothing changes.

## Still refused

- A field or box marked wrong with no words. An error is its words (WCAG 3.3.1).
