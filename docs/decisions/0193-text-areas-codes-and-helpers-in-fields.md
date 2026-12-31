# 0193. Text areas are counted in lines, a code takes letters, and a button may help a field from outside the Tab order

**Status:** Proposed, 2027-01-01. Widens [0117](0117-looks-of-a-field-with-less-drawn.md), [0171](0171-a-field-may-shape-what-is-typed.md) and [0165](0165-the-whole-list-of-behaviours.md)
**Waits for:** the maintainer to accept or refuse it at the merge.

**Box:** Components: atoms, behaviours. State: constraints.

## Context

Rebuilding other kits' fields from configuration stopped at the same places: a text area had one height and no rules, a code in boxes took digits only, and the small buttons in a field were each a stop for Tab.

## Decision

- **A text area** takes `rows` and `maxrows`, counts of lines and not lengths, `resize`, `paddingblock`, `readonly`, `minlength`, `maxlength` and `format: json`. JSON is read, and on leaving only the space between its parts is changed.
- **A code in boxes** takes `letters`, `kind: password`, a placeholder drawn a character to a box, `boxgroup`, `joined`, `boxgap` and `boxwidth`. It is still one input. This takes the place of "only digits go in" and of boxes refusing a placeholder in 0117.
- **`format: date`** reads a day typed as words in the page's language and sends it as year, month and day. It is put on when the field is left. A year is four digits, so none is guessed.
- **`check-on-leave`** says what is wrong in the field's `field-error` as the field is left. An empty field waits for the send.
- **`send-on-enter`** sends a form from a field of several lines. Shift with Enter makes a line.
- **`field-helper`** takes a button out of the Tab order only by naming the key that does the same from the field, so nothing is lost to a keyboard. It may repeat while held.
- **A native select** takes `multiple`, with `chosen` and `rows`. This widens row 15 of 0165.

## Turned down

- **A tab order setting on `button`.** It would let a page take any button away from a keyboard.
- **A pattern for a code.** A pattern is a formula in a structure ([0008](0008-pages-are-described.md)).
- **A select drawn with no brand edge or surface.** Every look is a brand's.

## Consequences

- An existing definition is unchanged. `digits` with `kind: password` was refused and is now a hidden number.
- Each platform builds these for its own fields.
