# 0206. A named step on every size an atom reads

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: base UI config and the UI config registry. Components: atoms.

Adds to [0024](0024-per-use-looks-are-named-steps.md) and [0127](0127-scale-steps-apis-and-maps-register-through-the-door.md).

## Context

A rebuild from config alone often could not give one use its own size. Some steps passed the check and drew nothing. Some atoms took no step. A control size a site added had no sizes of its own.

## Decision

1. **The page reads every step name the check takes**, such as `2xl`.
2. **The extent scale also takes a share**, such as `50%`.
3. **More atoms take a step.** `boxwidth` and `boxheight` on a stack and a row, `boxwidth` on a framed icon, `leastwidth` on a card and a button, `leastcolumn` on columns, `controlsize` on a select, a text field, a slider and the pages look of a list, `size` on a plot, `face` on a text area, `case` on a badge, and `labelsize`, `labelweight` and `labeltone` on a field group.
4. **A control size a site adds needs only its height.** The words, mark, track, padding and symbol are the small step's until the brand says `--controlsize-text-<step>` and its neighbours. Words are never under 12px and no control is under 24px.
5. **A control size also sets** the field height, the tab height, the pages size and the slider thumb. A symbol alone in a square frame takes less room at a control size, so the frame is the step's height.
6. **A heading may be rank 5 or 6.** Both take the look of rank 4 and are never under the small words.
7. **A bar may stand level with badges** (`layer: badge`). Never above a drawer, a dialog or a toast.

## Refused

A length typed on a use. A target under 24px. Words under 12px.
