# 0320. A double press is a second way to press a button

**Status:** Proposed, 2027-01-02. Built in the `double-press` behaviour
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Keeps: [0017](0017-accessibility-proved-by-tests.md), and [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), behaviours on atoms

## Context

A table where a person edits in place is often opened with a double press on a cell. Only `data-tree` heard one, so a table made of atoms could not be built that way.

## Decision

- **A behaviour, `double-press`, that reads a button.** A double press on the atom presses that button. It raises nothing of its own, so there is one action and one state.
- **The button is required.** It is how the keyboard, and a person who presses once, do the same thing. A double press is never the only way.
- **A control inside keeps its own.** A double press on a button, a link or a field does only what that control does.
- **Nothing is pressed while the button is hidden**, such as a row that is already being edited.

## Consequences

- A cell or a row takes it with its edit button beside the words.
- It does not add a button to a cell that has none.
