# 0237. A typed colour is a field with a behaviour

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (`colour-area`, the fields) and the behaviour registry

## Context

A colour picker is often typed into: a box for each channel, a hex value that the arrow keys step, a list that changes how the colour is written, and the numbers sent with a form. `colour-area` only picked with a pointer and the arrow keys, and sent nothing.

Drawing typed boxes inside `colour-area` would make a second text field and a second number field. An atom keeps one control ([0068](0068-no-atom-draws-a-control-it-does-not-keep.md)).

## Decision

- **A typed box is a `text-field` or a `number-field` with the behaviour `colour-entry`.** It shows the colour, or one channel of it, rewrites what is typed, puts back what is no colour, and raises `colour`. A composition holds the one colour and gives it to every part.
- **`colour-area` sends what it picks with a form**, under `name`, `xname` and `yname`, as hidden inputs. A hidden input is no control: nobody sees, reaches or operates it. This replaces the line of [0174](0174-controls-do-form-duties-share-a-track-and-take-a-size.md) that says only fields draw inputs: a picked colour must go with its form. One small function makes them, and it can make nothing else.
- **The screen's own eye dropper is a behaviour on a button**, `pick-screen-colour`. A browser with none shows no button.

## Consequences

- The typed boxes look, fail and are named like every other field, in every brand.
- A page that wants channel boxes wires them in a composition. No atom grows a mode for each way of writing a colour.
- A trigger that shows a gradient is not covered: a chip shows one colour.
