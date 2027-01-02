# 0182. A schedule atom for events by the hour

**Status:** Proposed, 2026-12-31. Widens [0068](0068-no-atom-draws-a-control-it-does-not-keep.md): an event is a control the atom draws and keeps Changed in part by [0205](0205-tables-and-the-schedule-take-more-from-config.md). Widened by [0246](0246-items-of-a-schedule-and-a-window-beside-its-opener.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms; the door (one rule). Changes one line of [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): a scheduler is no longer left to a company's own block

## Context

Events placed on a grid of time by their start and end cannot be composed. No atom sizes or places a block by a value, and nothing does sums on times. A tool that needs a week of bookings writes all of it by hand, and almost always leaves out the keys and any way to move an event without dragging.

## Decision

- **One atom, `schedule`.** One to seven days, or several resources on one day. Events that overlap stand side by side.
- **Times are wall clock times** with no time zone, such as `2026-06-01T09:30`, moved by a step of a quarter, a half or an hour. Events and resources are bound from content or an answer, never typed in (IR242).
- **The grid is one control with one stop for Tab,** as a grid of days is ([0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md)). An event is an item of it, not a `button` atom. The arrows go from event to event and End goes to a free time.
- **A drag is never the only way** (WCAG 2.5.7). With `edit`, Alt with the arrows moves an event and Shift too sets its end, as 0165 moves a card. A person moves a free time with the arrows and presses Enter to make an event. A tap on empty time makes one.
- **The buttons are real buttons.** The atom draws none ([0068](0068-no-atom-draws-a-control-it-does-not-keep.md)). The page puts a button in each of the slots `earlier`, `later`, `back`, `forward`, `shorter` and `longer`. They show while an event is in hand. With `edit` and an empty slot the check refuses the page (IR243).
- **An event is as tall as its time,** and never less than one step, which is a target of 24px or more ([0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md)). Its words may need more. So it grows to show them all while it is pointed at, pressed or has the focus, over what is under it. The accessibility gate measures it with the focus (WCAG 1.4.12). Its whole name is always there for a screen reader.
- A change is drawn at once and raised as `move`, `make` or `open`. A new list of events replaces what was drawn.

## What was weighed

- **Buttons drawn by the atom.** 0068 refuses it, and the page could not give them the brand's button looks.
- **A behaviour that moves events.** It would have to know the atom's times, so it would be half of the atom written again.
- **A tap on an event, then a tap where it goes.** It has a state a person cannot see.

## What is not built

A month view with events in its days, a timeline with time across, several days of several resources, events with no time, events that repeat, and a drag between two schedules.
