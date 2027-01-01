# 0265. A rule across two inputs, and a print asked for from another composition

**Status:** Proposed, 2027-01-02. Adds to [0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md) and [0165](0165-the-whole-list-of-behaviours.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** State: constraints; Components: behaviours

## Context

The one rule that read a second input was `matches`, so a form could not say that an end date is no earlier than its start. `print-part` points at a part of its own composition, so an export menu in a toolbar could not print the table under it.

## Decision

- **One more rule, `not-below`**, with `field`, another input of the same action: a number, a day, a time or a moment is no less than that one. With either empty it says nothing, and `required` says what must be given. Like `matches` it is not for a slice.
- **`print-when-asked`** sits on an atom and prints it, or the part of its composition it points at, each time the number it is given goes up. The button's composition raises an event, what holds both adds one to a local value or to shared state, and the value is handed down. No composition reaches into another.
- **A list with `move-between` raises `over`** while an item dragged from another is held over it, so a place to drop can show itself. It needs no new way to drag: an app's own items already go from one list to another, by a button and by the keys too.

## Weighed

- **A handle that crosses compositions.** Refused: a handle names a part of the composition it is written in ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).
- **A print step in `on`.** A new kind of step for one use, carried by every page.
- **A rule written as a formula.** Refused by 0125: the list is closed.

## Consequences

- A site on an older release does not know `not-below`, and refuses nothing for it. The backend checks again, as for every rule.
