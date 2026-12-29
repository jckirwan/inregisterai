# 0155. A total of one field, of a list and of each group

**Status:** Proposed, 2026-12-30, #399. Built for the web
**Waits for:** the maintainer's yes to `total` on `grouped` and `of` on `total`.
**Box:** State: derivations. Adds to [0133](0133-groups-any-of-and-a-search-over-several-fields.md), which left it open, and to [0074](0074-filter-sort-and-search-a-list-by-named-tests.md)

## Context

A list can be grouped, and a list of numbers can be added up. Nothing could add up one field of the items, so a page that shows orders by month could not show what each month came to.

## Decision

- **`grouped` takes `total`, the name of a field.** Each group then has a `total` beside its `key` and `items`: the sum of that field's numbers. With no `total` named, a group has none, as before.
- **`total` takes `of`, the name of a field.** It adds up that field of the items, for the whole list. With no `of`, it adds up the items themselves, as before.
- An item with no number in the field counts as nothing, as it does in `total` today. Digits typed as words are not a number.
- The check holds both to the fields the items have (IR320), knows the shape of a group with a total, and follows a total of a secret field as it follows any field an operation reads.

The total is on the group, and not only worked out where the group is drawn, so the groups can be sorted by it. That takes a site's own helper of two steps, `grouped` then `sorted` ([0084](0084-a-sites-own-helper-is-steps-not-code.md)).

## Turned down

- **Other sums, such as an average or the largest.** No page asks for one. Each would be a new named choice here, never a formula.
- **Several totals at once.** One field is what the need was. A second is another `grouped`.
