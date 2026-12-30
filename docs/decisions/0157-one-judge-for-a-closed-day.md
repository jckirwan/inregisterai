# 0157. One judge for a closed day: the `open-day` rule, as it is typed and as it is sent

**Status:** Accepted, 2026-12-30, #399. Built
**Waits for:** the maintainer's yes to keep the name `day-refusal` for what is said as a person types.
**Box:** State: constraints. Adds to [0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md) and [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md)

## Context

`date-range` shows why a closed day cannot be given while the person types it. The helper `day-refusal` works that out. An `open-day` constraint refuses the same day when the form is sent. The gap map asked for one in place of the other.

They do two jobs. A constraint is judged when an action is asked for, and a composition does not know which action its form will reach. Without the helper the person would learn of a closed day only after pressing. [0134](0134-what-state-still-lacks-and-the-choices-it-needs.md) proposed to keep it.

What was wrong is that each had code of its own for the same question, and they did not always agree: an end before its start was judged by one and passed over by the other.

## Decision

- **The `open-day` rule is the one judge.** `day-refusal` asks it, with the days and the start it is handed. So a day refused as it is typed is one the constraint refuses, for the same reason.
- **`day-refusal` stays, as the way a page shows that answer while a person types.** `date-range` does not change, and no site has to.
- A page with an action writes the days once, in the constraint, and binds `"unavailable": "@constraint.<name>.days"`, as before. The calendar, the typed day and the send then all read one list.
- An end before its start, on a closed day, now says that the day is closed. It said nothing before.

## Turned down

- **Taking the helper out.** The words would wait for the send.
- **A field that names its constraint.** 0125 turned it down: the rule would be listed on the field and on the action.
