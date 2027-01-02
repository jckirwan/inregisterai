# 0179. A fuller calendar, and a date and time typed in parts

**Status:** Proposed, 2026-12-31. Changed by [0202](0202-periods-weeks-a-dial-and-more-calendar-settings.md), and in part by [0300](0300-a-brand-may-keep-a-frames-height-round-its-buttons-and-parts.md). Widens [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md) (segmented entry, week numbers, two months, several days) and row 86 of [0165](0165-the-whole-list-of-behaviours.md). Widens [0068](0068-no-atom-draws-a-control-it-does-not-keep.md): the parts of a typed date are controls the atom draws and keeps. Takes the second choice of [0108](0108-a-calendar-jumps-to-a-month-and-a-year.md). Changed by [0192](0192-fields-edges-labels-and-notes.md).
**Waits for:** the maintainer to accept it at the merge.
**Box:** Components: atoms and the block registry; UI config and brand: brand settings

## Context

A rebuild of other kits' components could not say how a calendar looks or behaves in common ways, and could not draw a date field in the brand's look. 0086 left segmented entry, week numbers, two months and several days out: the browser's field has parts already, and the rest were one screen's wants. The maintainer has since asked for every gap to be handled. They are not one screen's wants: many kits have them.

## Decision

**The grid (`day-grid`) takes named settings**, each off by default, so nothing drawn changes: `firstday`, `weekdaynames` (short or one letter), `outside` (days of the months either side), `weekends` (tinted), `weeknumbers` (ISO 8601), `months` (1 or 2), `disabled` with a reason, `readonly`, and `pick: several` with `days`. Its `month` event also carries `year` and `monthofyear`. The `calendar` recipe passes them on, and with `monthoptions` and `yearoptions` shows two selects in place of the heading.

**A brand sets a day apart from other chosen controls:** `--day-picked-surface`, `--day-picked-text`, `--day-picked-line`, `--day-range-surface`, `--day-weekend-surface`, `--day-today-line`, `--day-size` (never under 24px) and `--day-radius`. Unset, a day follows the chosen and highlight settings, as before. The check holds each colour a brand sets to 4.5 for words and 3 for edges.

**A new atom, `segment-field`**, for a date, a time or both, typed in parts, or a start and an end in one edge.

- Each part is a spin button with its name from `Intl`, the keys of the ARIA Authoring Practices, typed figures that move on, and Backspace. A pasted date fills every part. A part can be edited, so a phone shows its keyboard of figures.
- The order, the marks and the 12 or 24 hour clock come from the page's language and region. `order`, `hourcycle`, `seconds` and `step` are named choices, never a typed format.
- Each part is as large as the brand's tap size, as anything a person presses is, so a long field wraps on a narrow screen. A use may name `tap`.
- What is sent is a hidden input of the browser's own kind, so forms, `required`, `min`, `max` and reset work. The browser words what is wrong.
- It needs an atom: no composition can take typed figures apart, and the browser's field cannot be drawn apart.

**`date-field` and `time-field` stay the advice.** They are the browser's own, with a phone's picker. `find` says so.

## What stays left out

- A typed format such as `DD.MM.YY`, or a mask.
- Presets such as last week: they are a page's own buttons.
- A picker that opens from `segment-field`. A site places it beside a button and a calendar in a popover.
- Calendars other than the Gregorian, and time zones.

## Consequences

- One more atom a tool can pick wrongly. Its purpose says to use `date-field` first.
- The web draws it. Each platform that takes it writes its own.
