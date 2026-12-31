# 0172. Every field may hold things in its edge and name itself, and a set of fields has one error

**Status:** Proposed, 2026-12-31. Widens [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): what `text-field` did, every field does. Changed by [0192](0192-fields-edges-labels-and-notes.md): a required set of checkboxes may give `invalid` words.
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms

## Context

Only `text-field` could hold an icon, a unit or a button inside its edge, or draw its label inside. A set of checkboxes could not be marked wrong as one.

## Decision

- `number-field`, `date-field`, `time-field`, `text-area` and `select` take the slots `start` and `end`, and the words `label` with `labelplace` (`above`, `inside`, `raised`). A field given neither is drawn as before. A `field-label` still works.
- `children` on a block with slots `start` and `end` fills its one other slot, so a select's options stay its `children`.
- `field-group` takes `field` and `required`. A `field-error` for its name marks every control in it as not valid, with one set of words. `required` marks its title and requires one of its radios.
- `radio` and `switch` take `required`.
- A set required with checkboxes or switches and no radio is refused (IR328): nothing could hold anyone to it.

## Still refused

- A field marked wrong with no words. Colour alone says nothing to many people (WCAG 1.4.1, 3.3.1), so there is no `invalid` switch: an error is its words.
