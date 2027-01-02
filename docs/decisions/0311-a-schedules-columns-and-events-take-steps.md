# 0311. A schedule's columns and events take steps

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: three settings. Components: the `schedule` atom.

## Context

Schedules rebuilt from another kit had rows of another height, columns set apart where the kit joins them, events with other corners and words, and a line for the time that the kit leaves out.

## Decision

- `schedule` takes `columngap`, a step of the space scale, for the time view. Step 0 leaves one line between two columns.
- `schedule` takes `headsize` and `headweight` for the words that head its columns.
- `schedule` takes `eventsize`, `eventweight`, `eventround` and `eventpadding`, each a named step.
- `schedule` takes `notime`, which draws an event's title only. The event's name still says its time.
- A brand may set `--schedule-row-height`, the height of one step of the time view, never under 24px.
- A month takes `weekrows: six`, as `day-grid` does, `headsize`, `headweight`, `headtone` and `headrule` for the names of its days, and `dayalign` for where a day's number stands.
- A brand may set `--schedule-week-height` and `--schedule-head-height`.
- `cut` keeps the title and the time to one line each, as [0216](0216-marks-rows-and-clocks-take-the-rest.md) says. One line in all is `cut` with `notime`.
- The small buttons round a schedule are a page's own buttons, and take `controlsize` and `density` already.

## Consequences

- No schedule that is drawn now changes.
- An event still grows to hold its words under a pointer and in focus.
