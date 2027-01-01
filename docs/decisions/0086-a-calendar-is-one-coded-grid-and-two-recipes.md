# 0086. A calendar is one coded grid and two recipes, and typed dates stay the browser's

**Status:** Accepted, 2026-12-23, with the merge of #371. Issue #341 (a date range, and segmented date entry). Adds to [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), [0062](0062-the-product-ships-atoms-and-recipes.md) and [0069](0069-a-small-set-of-named-operations-composed-through-args.md). Keeps [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) Changed by [0179](0179-a-fuller-calendar-and-a-field-of-parts.md). Changed by [0202](0202-periods-weeks-a-dial-and-more-calendar-settings.md).
**Box:** Components: atoms and the block registry (recipes); State: derivations (one helper); the door (one rule)

## Context

Two things could not be made from registrations: a range of dates with one button that opens a calendar in the brand's look, and a date typed as a separate day, month and year.

An AI tool asked for "a date picker" has the most room to go wrong here. It will write a calendar by hand, and leave out the keys, the language and the closed days. So the question is not which date blocks to have. It is the least code that leaves a tool no reason to write its own, and one clear answer for each need.

## Decision

**What is coded: the grid of days, and nothing else.**

| Part | What it is | Why |
|---|---|---|
| `day-grid` | Atom | A grid of one month, with one stop for Tab and the keys of the ARIA Authoring Practices. The table atom and `grid-cells` cannot do it: the cells are worked out from a month, a language and the days picked, and a composition has no sums on dates |
| `calendar` | Recipe | The grid, a button either side and the month's name |
| `date-range` | Recipe | One group: two `date-field` blocks, one button, and a card that holds the calendar |
| `day-refusal` | Helper | Why a day cannot be picked, from the same list the grid reads, so a typed day is held to what the calendar shows |

- **The grid draws no button** (0068). It raises `month` with the month it shows and the ones before and after that hold a day in reach. The recipe's buttons set those, so no composition does sums on dates.
- **The grid is never used bare by mistake.** Its `month` has the new format `changing`: it must be bound to a local value its card sets, or a state value its page sets with an action or an address link. Typed in, or kept where nothing sets it, a person with a finger could never reach the next month, and nothing on the page would look wrong. A block that takes the month as a setting hands the rule on to the page that gives it. The check refuses it (IR181), and the fix leads to the block that has the buttons. Any block may use the format. The check does not hold which control sets the value: a grid whose own `month` event is the only thing that sets it passes, and moves by its keys alone. Nor does it look at a block no page uses yet, whose month is a setting, until something gives it.
- **`date-time` takes `show: month`,** which writes the month and its year. That is the calendar's heading.
- **`focus-restore` takes `to`,** the part that takes focus as a panel opens, so opening the calendar lands on the picked day.

**What a person gets.**

- The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down by a month, with Shift by a year. Enter or Space picks. Every day is at least 24px each way at 320px wide.
- The first press takes one end of a range and the second the other, in either order. Nothing changes until both are picked, so Escape half way leaves the dates as they were.
- Days before `min` and after `max` cannot be reached. An `unavailable` day can, and says its reason, in words from the page. A range never passes over one: focus goes to the day in the way.
- The month, the days and the first day of the week come from `Intl`, for the page's language and region. A page in `en` starts on Sunday and one in `en-NZ` on Monday. A browser that cannot say starts on Monday.
- A day is its date alone, such as `2026-12-07`, in the Gregorian calendar. There is no time and no time zone. "Today" is the day where the person is.

**Which to use.** `find` says this too, in each card's purpose:

| Need | Use |
|---|---|
| One date in a form | `date-field` |
| A start and an end in a form | `date-range` |
| One day from days where some are closed | `calendar` |

## Left out, and why

- **Segmented date entry.** The browser's own date control, which `date-field` draws, is already a day, a month and a year as separate spin buttons, in one form control, with a phone's own picker. A second one would add a choice a tool can get wrong and the check cannot catch. What it would add is the page's language where the browser is set to another: the browser orders and names the parts in its own. `date-field` says so by its other names, `segmented-date` among them.
- **Two months side by side, week numbers, several separate days and times.** One screen's want, not a gap.
- **Presets,** such as last week. They are a page's own buttons that set `start` and `end`.
- **A rule for closed days,** such as every Sunday. The page gives the list of days, which the backend knows.

## Consequences

- `date-range` holds the `calendar` recipe, so a site registers both. The door names the missing one.
- A closed day typed in a `date-field` shows its reason and marks the field as not valid. It does not stop the form, since only the backend knows what is still free. The page's action must check again.
- `date-field` no longer clears a half typed date when the page holds its value as it changes.
- The grid is drawn by the web only, as every atom is until a platform has code for it.
