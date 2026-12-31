# 0178. Helpers for sums and for plain days

**Status:** Proposed, 2026-12-31.
**Waits for:** the maintainer to accept it at the merge.
**Box:** State: derivations; Content, language and region: formatters

## Context

A rebuild of other kits' components could not work out a line total, a share, an average, the ends of a scale, the day a week from now or the days of a month. A page typed those answers, or could not be written. [0069](0069-a-small-set-of-named-operations-composed-through-args.md) keeps a small closed set of operations, so each new one needs a record. [0084](0084-a-sites-own-helper-is-steps-not-code.md) sends a real calculation to a backend.

## Decision

- **Sums:** `times`, `divided` (with `round`: down, up or nearest), `average`, `least` and `most` (with `of`, a field, as `total` has). Dividing by 0 gives 0, and so does a list with no number.
- **Plain days:** `date-add` (days, weeks, months or years), `date-test` (before, on or before, same, on or after, after), `date-part` (year, month, month of the year, day, weekday, ISO week number) and `date-days` (the days of a week or a month). A day is its date alone in the Gregorian calendar, with no time zone, as [0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md) says.
- **`join` takes `between`**, a named separator and never typed words: space, none, hyphen, comma, slash, dash or dot. Left out, a space, so nothing drawn changes. It replaces the typed `between` that [0108](0108-a-calendar-jumps-to-a-month-and-a-year.md) sketched.
- **More date forms are formatters**, not new kinds: `shows` of a date formatter also takes `month-name`, `year`, `weekday`, `day`, `weekday-date`, `numeric` and `date-time`, and a date formatter takes `to`, which writes a range as the language does.

## What was weighed

- **One `calculate` helper with an operator arg.** Refused by 0069: the check could not say what it takes.
- **Today's date as a helper.** A helper must give the same for the same things. The page hands over the day.

## Left out

Powers, roots, remainders, time zones, other calendars and sums on times of day. Ask a backend.

## Consequences

Ten more small functions for each platform to write, with their cases.
