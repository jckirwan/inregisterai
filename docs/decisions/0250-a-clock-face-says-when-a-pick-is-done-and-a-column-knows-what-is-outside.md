# 0250. A clock face says when a pick is done, and a column of times knows what is outside

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes, with the merge.
**Box:** Components: atoms; State: derivations (one helper)

Widens [0202](0202-periods-weeks-a-dial-and-more-calendar-settings.md).

## Context

A press on a clock face should move a time picker from hours to minutes. The dial raised the same `change` for a key, a drag and a press, so moving on would jump away at the first arrow key. A column of hours or minutes could not tell which of its rows were outside the first and last times allowed.

## Decision

- **The dial raises `done`** once a press or drag on its face is let go, and on a clock face when Enter or Space is pressed. `change` stays as it was. Enter on a clock face no longer sends its form.
- **A helper `time-out`** says whether an hour, or a minute of a chosen hour, is outside `min` and `max`. A column hands it to `disabled`, with the reason in the page's words.
- **The columns themselves are made of what there is**: a `scroll-box`, toggle buttons with `roving-focus`, and `scroll-to` with the chosen key. `date-part` takes the hour and minute out of `10:30`, so a column can start from a field's value.
