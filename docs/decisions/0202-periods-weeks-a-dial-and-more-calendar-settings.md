# 0202. A grid of periods, a week in one press, a dial, and more calendar settings

**Status:** Proposed, 2027-01-01. Widens [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md) (presets, two times) and [0179](0179-a-fuller-calendar-and-a-field-of-parts.md). Changed in part by [0249](0249-calendars-take-weeks-unpick-ready-picks-and-days-that-hold-blocks.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms and the block registry; UI config and brand: brand settings

## Context

A rebuild of other kits' date parts from settings alone could not pick a month, a quarter, a year or a week, could not go up a level from a calendar's heading, could not set the look of a range or of a closed day, and could not pick a value round a circle.

## Decision

- **`day-grid` takes `unit`:** month, quarter, year or decade. It is the same grid with the same keys, range band and preview. A value is written `2026-12`, `2026-Q4`, `2026` or `2020`. A period is closed only where closed days cover all of it.
- **`view` shows a wider level to move by.** A press there goes down a level and raises `view`. The grid still draws no button: the `calendar` recipe's `zoom` makes its heading one, from the new `title` and `above` of the `month` event.
- **`pick: week`** takes a whole week in one press. A week with a closed day is not taken.
- **Named settings:** `weekdaynames: two`, `notes` (words in a day, also heard), `promptunseen` and `fullwidth`.
- **Brand settings:** `--day-range-line`, `--day-range-radius`, `--day-refused-text`, `--day-weekend-text` and `--day-today-decoration`, with floors. A closed day stays struck through.
- **`segment-field` takes `separator`** (slash, dot, hyphen, space) and words for each empty part. An error marks every part as not valid.
- **A new atom, `dial`:** a slider drawn round, as a ring or a clock face. Its one control is the browser's range input. A ring of hues is `colour-area` (0214). No composition can read an angle from a press. The arrow keys, Home, End and Page keys move it, a press sets it, and a drag is never the only way.
- **A recipe, `moment-range`:** days, two times, ready ranges and a summary.

## What stays left out

- A clock face read as a listbox. The dial is a slider, which says the value as it changes.
- A typed format or a mask.
- A control of its own inside a day of the grid. A day takes words only.

## Consequences

- The grid's cells are made again when the level changes. Focus moves to the new stop.
- With `view` or `unit` set, a site words the calendar's two buttons so they fit a page of years too.
