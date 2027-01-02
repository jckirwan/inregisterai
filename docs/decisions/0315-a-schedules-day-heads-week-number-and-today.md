# 0315. A schedule's day heads, week number and today

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `schedule` atom. UI config and brand: two settings.

## Context

A room or staff planner needs a week and a month by resource. The timeline over several days and the days view over a month already draw both, with hour columns, overlaps side by side, drag and the press on free time. What a planner could not do was head a day on one line, number the week, or colour today as the brand wants.

## Decision

- `headlook: line` sets the weekday and the number on one line in the time view.
- `weeknumbers` writes the ISO week number at the time view's corner.
- A brand may set `--schedule-today-surface` and `--schedule-today-text`. The check holds the number at 4.5 in the circle and the circle at 3 on the page.

## Consequences

- No schedule that is drawn now changes.
- Today stays a circle, so it is a shape as well as a colour.
