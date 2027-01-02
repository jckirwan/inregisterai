# 0323. A read-only field may open the part that sets it

**Status:** Proposed, 2027-01-02. Built in the `disclose` behaviour
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Adds to: [0234](0234-a-text-field-may-open-its-own-dialog.md)

## Context

A date that is chosen and never typed is a read-only field with a calendar. `disclose` opened nothing from a read-only field, so a press on it did nothing.

## Decision

- **`disclose` takes `picker`.** It says the part is how the value is chosen. A read-only field then opens it on a press, the Down arrow, Enter or Space.
- **Not on focus**, which would change the page as a person passes (WCAG 3.2.1). `fromfocus` is still asked for apart.
- **Left out, a read-only field opens nothing**, since read only also means a value a person may not change.
- **A disabled field opens nothing**, picker or not.

## Consequences

A screen reader hears a read-only field that opens a dialog, as a pick-only combobox is.
