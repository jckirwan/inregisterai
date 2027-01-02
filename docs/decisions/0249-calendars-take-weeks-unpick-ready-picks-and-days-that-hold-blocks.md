# 0249. A calendar picks weeks, lets a pick go, takes ready picks, says a wrong pick and holds blocks in its days

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes, with the merge.
**Box:** Components: atoms and the block registry (recipes)

Widens [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md) and [0202](0202-periods-weeks-a-dial-and-more-calendar-settings.md). The grid stays the one coded part.

## Context

Real pickers of weeks, months and quarters could not be made from the calendar. Several weeks could not be picked in a grid. A pick could not be let go. A button such as "This month" could not set what the calendar held. A wrong pick had no words. A day could hold a few words, and no blocks. A quarter could not be written as words.

## Decision

- **`pick: weeks` and `pick: weekrange`.** Several whole weeks, or a first and a last. A week with a closed day in it is not taken.
- **`unpick`.** A second press on the picked day, week or period takes the pick away.
- **`readypick`.** A value such as `2026-12`, or `2026-12-07/2026-12-13`, that is picked each time it is given anew. The `calendar` recipe takes a list of `presets`, draws a button for each, and hands the pressed one to the grid. The page keeps `start` and `end` as its own.
- **`error`.** Words under the grid, which also marks the grid invalid.
- **A slot `content` with `contentdates`.** This replaces the line of [0202](0202-periods-weeks-a-dial-and-more-calendar-settings.md) that says a day takes words only: a calendar of events or prices needs pictures and badges in the day itself. Each block stands in the cell of its day. The cell is named by the date and what it holds. The blocks are words, pictures and badges. A control in a day keeps its own press and keys, and adds Tab stops, so use `schedule` where events are acted on.
- **`--day-content-height`** is how tall such a day is.
- **The `calendar` recipe takes `firstshown`** (the month shown first) and `titletone` (the colour of the zoom heading).
- **A `quarter` formatter.** `Intl` writes no quarter, so a date formatter with `shows: quarter` uses the words `format.quarter`, with `{quarter}` and `{year}`. `date-part` reads `2026-Q3` and `2026`.

## Consequences

- A range still starts again on a press, so `unpick` is refused with it.
- Ready picks are the page's to get right: a closed day given as a ready pick is shown as picked.
