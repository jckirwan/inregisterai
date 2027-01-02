# 0312. A calendar's numbers, names and room take steps

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: two settings. Components: the `day-grid` atom and the `calendar` recipe.

## Context

Calendars rebuilt from other kits had smaller day numbers, larger weekday names, days set apart from each other, and a month heading of another weight.

## Decision

- `day-grid` takes `size` for its numbers and `headsize` for the names of the weekdays. The smallest step is 12px.
- A brand may set `--day-gap-inline` and `--day-gap-block`, the room between days. A band between the ends of a range is broken by room along a week, so a brand that shows ranges leaves it unset.
- The `calendar` recipe takes `daysize`, `headsize`, `headweight` and `titleweight`.
- The size of a day, the shape of the picked one and the weight of its number were settings already: `--day-size`, `--day-radius` and `--chosen-weight`.

## Consequences

- No calendar that is drawn now changes.
