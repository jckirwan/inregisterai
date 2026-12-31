# 0211. More named operations, formatter settings, early list edits and four behaviours

**Status:** Proposed, 2027-01-01
**Box:** State: derivations, effects and timing, the contract layer; Content: formatters; Components: behaviours
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

Pages built from config alone could not split a day from a time, list months or years, number a list, change one item of it, show a message before the site answered, or write a figure the way a page needed. Each was a missing step, not a missing block.

## Decision

- **More operations on the closed list of [0069](0069-a-small-set-of-named-operations-composed-through-args.md).** Dates and times: `now`, `date-at`, `date-gap`, and more of `date-part`, `date-test` and `date-days`. Lists: `appended`, `changed`, `numbered`, `by-day`, `computed`, `share-cells`, `number-run`, and more of `where`, `grouped`, `total`, `join` and `page-window`. Languages: `text-direction`. None takes a function or a formula. `computed` picks from four named operations.
- **`now` reads the clock.** It is the one operation whose answer is not decided by what it is handed. It takes `at` in its place, which its cases use.
- **A list in `join` is its items**, each a part.
- **Formatter settings:** `sign`, `grouping`, `marks` for numbers, `clock` for a duration, `word`, `seconds`, `hours`, `am` and `pm` for dates. `marks` is a named pair, for a figure that must read one way in every language. It narrows [0067](0067-formatters-by-name-in-the-content-layer.md) only where a formatter or an amount asks.
- **`before` and `failed` on an action.** List edits only ([0187](0187-notes-are-a-list-in-state-that-any-part-changes.md)), only with a call, bound to `args.`. `before` is made as the call is sent and `failed` when it fails or is withdrawn. With `before`, an older press's edits in `sets` are still made. A plain value is not allowed in either, since an older press could overwrite a newer one.
- **A form's `submit` carries `values`.** What its own fields hold, with no secret, no hidden value and nothing joined from outside. A control that has been a password stays secret. The check gives `values` the marks of every field in the form.
- **Four behaviours:** `watch-value`, `colour-scheme`, `reading-direction` and `focus-place`.
- **A function key may be a shortcut alone**, since it types no character (WCAG 2.1.4).
- **A note's clock waits while the window is not in use.**

## Weighed

- **A clock operation that ticks.** A clock that runs is `time-left`. An operation is worked out when what it reads changes.
- **A formula written as words.** It is code typed into data. A real calculation is a call to a backend ([0084](0084-a-sites-own-helper-is-steps-not-code.md)).
- **A node setting that leaves a part out of a server's drawing.** `watch-value` with `start` does it with a local value.

## Consequences

- A page a server draws shows the server's clock where `now` is used, until it wakes.
- `by-day` and `share-cells` can list one item many times, so a site's own helper that uses one is over the size limit. Use them on the page.
