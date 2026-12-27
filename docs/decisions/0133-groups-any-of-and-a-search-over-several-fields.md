# 0133. A list may be grouped, pass any of its tests, and be searched in several fields

**Status:** Accepted, 2026-12-27, with the merge of the pull request for #398 and #399. Built for the web. Adds to [0074](0074-filter-sort-and-search-a-list-by-named-tests.md), and replaces one line of it: "All tests must pass. There is no "or" between tests"
**Box:** State: derivations

## Context

0074 left three things open: grouping a list, "any of these" between tests, and a search over several fields at once. [0054](0054-a-fourth-layer-content-language-and-region.md) lists group and search among the derivations.

## Decision

- **`where` takes `pass`: `all` (the default) or `any`.** With `any`, an item stays when at least one test that is on passes. With no test on, every item stays, as before. There is still no test inside a test. "These filters, and any of those" is two `where`s, one after the other.
- **A test may name more fields in `also`.** The test passes when any of its fields does. That is a search box over a title and an author, as one test among the filters. Each word is sought in one field, never across two.
- **`grouped` splits a list by one field.** It gives `[{ "key", "items" }]`. Groups come in the order first met, so a `sorted` before it sets their order. Items with no value are one group with an empty key, last. Each item is in one group: a field that is a list or a group is no value.
- The check holds `also` and `by` to the fields the items have (IR320), and follows both when it looks for a secret on its way to an address.

## Turned down

- **A test that holds tests** (`{ "any": [...] }`): a formula as a tree. 0074 ruled it out.
- **An item in every group of a list field:** the answer could grow without a bound, which the limits of [0084](0084-a-sites-own-helper-is-steps-not-code.md) are there to stop.
- **`within-count` as a derivation.** The gap map called it one. It is not: it raises an event so that the page number is changed, and a derivation only works out a value. [0088](0088-a-call-may-follow-shared-state.md) made it a behaviour, and it stays one. Showing a page number held to the last one is already `page-step`.

## Consequences

- A site that declares no helper of these names loses nothing: a site's own helper has a dot in its name.
- No block takes groups as one value. A composition repeats over the groups, then over each group's items.
- Total of one field of each group is still not there.
