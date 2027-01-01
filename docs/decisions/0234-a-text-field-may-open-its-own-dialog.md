# 0234. A text field may open its own dialog

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the behaviour registry

Adds to [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): what `disclose` may sit on.

## Context

A typed date or time with a calendar often has no button beside it: a press in the field opens the part. `disclose` sat on a button only.

## Decision

- **`disclose` also sits on `text-field`.** A behaviour's `attachesTo` may name an atom as well as a kind of control, so a date field, whose control the browser draws with a picker of its own, is still refused.
- **The field is then a combobox that opens a dialog** (`role="combobox"`, `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`). A part with no role of its own is the dialog.
- **A press in the field opens and never closes**, so the next press places the caret. The Down arrow opens the part and goes into it. Alt with the Down arrow opens it and keeps focus in the field. With `onfocus`, focus does.
- **Focus leaving the field and its part folds it**, and closing it from inside puts focus back on the field.
- A behaviour says which ARIA it keeps on a typed field under `typed`, apart from what it keeps on a button under `control`.

## Consequences

- What is typed stays the field's value: the part only helps. `format: date` reads the words.
- `dismiss` on the part takes the field in `besides`.
