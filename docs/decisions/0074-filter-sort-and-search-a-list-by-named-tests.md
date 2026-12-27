# 0074. Filter, sort and search a list by named tests

**Status:** Accepted, 2026-12-22, with the merge of #353. Issue #346. Builds more of the derivations box of [0054](0054-a-fourth-layer-content-language-and-region.md). Widens [0069](0069-a-small-set-of-named-operations-composed-through-args.md). Keeps [0008](0008-pages-are-described.md) (no inline expressions). Replaced in part by [0133](0133-groups-any-of-and-a-search-over-several-fields.md)
**Box:** State: derivations (named helpers and `via`)

## Context

A list page holds a few hundred records and a dozen filters that all apply at once: a number within a least and a most, a choice of names, words contained in a field, a yes or no, the items a person marked and wants hidden. It sorts by a chosen field, offers each filter the values the records have, and says how many filters are set and how many records show.

The helpers of 0069 could not do this. Every list operation worked on whole items by their `key`. None looked at a field of each item, so no filter could be made. `grid-rows` sorts rows of cells by one column, by code units, with a missing value first. Nothing read a number a person typed, such as `950k`, and nothing listed the values of a field.

What already worked: a number compare, adding and counting, taking part of a list, toggling a chosen name, and setting one field of a group held in a composition. A worked-out value still cannot be the first operand of a bind, but it can be a composition's setting, and the composition works on it by its name. That is how two steps are written one after the other.

## Decision

- **`where`: the items that pass every test.** `tests` is a list. Each test names a `field`, one of a closed list in `is`, and what to compare with in `to`:

  | `is` | The item stays when its field |
  |---|---|
  | `at-least`, `at-most` | is a number not below, or not above, `to` |
  | `equals` | is the same as `to` |
  | `one-of`, `not-one-of` | is, or is not, one of the names in `to` (one name or a list) |
  | `has` | is a list holding every name in `to` (one name or a list) |
  | `contains` | holds the words of `to`, whatever the letter case |
  | `filled` | holds something, when `to` is true |

- **A test with nothing to compare with is off.** When `to` is left out, null, empty words or an empty list, every item passes it. So a filter nobody has set does nothing, and an item with no value drops out only when a bound is set. A bound that is not a number is off too.
- **All tests must pass.** There is no "or" between tests and no test inside a test. A choice among names is `one-of`.
- **`read-number`: a number a person typed.** `1,800`, `950k` and `1.2m` are read. Commas go only between groups of three, the point is a full stop, and `k` and `m` mean thousand and million, in every language. Words that do not read give nothing, so a test that uses them is off. With `"part": "unreadable"` it says whether something was typed that does not read, so the page can say so.
- **`sorted`: a list in order of one field.** `by` names the field and `direction` is `ascending` or `descending`. Numbers go in order of size and words in the order of the page's language, with digits inside words read as numbers. An item with no value goes last, both ways.
- **`values`: what a field holds across a list**, each once, in the same order. A field that is a list gives each of its names.
- **`count` also counts a group's fields**, and with `"filled": true` only those that hold something. That is how many filters are set, when a group holds them.
- **An arg may be a list or a group with binds inside it.** Each bind is read where it sits. Before, only an arg that was itself a bind was read.
- **A field's name is data, not a path.** It is one name, with no dots. 0069 refused operations that take a field path or a test written as a formula. This narrows that: one field's name, and one test from a closed list. The check refuses a name the items do not have (IR320), so a misspelt field cannot quietly empty a list.
- **Order by language is the one place a helper reads the language.** 0067 kept helpers the same everywhere. `sorted` and `values` take the page's language for words only. Their worked cases name a language, as a formatter's do.
- **A helper over a list is worked out again only when something it reads has changed.** The page drawer keeps the last answer for each bind and list. The same list and the same args give the same answer, the very same list, so whatever reads it has nothing to do. This relies on values being replaced, never changed in place, which state, local values and call answers already do.

### Rejected

- **One helper for each filter** (`pages-between`, `in-genres`): one-off helpers, and a site cannot add the next one.
- **A filter written as a formula** (`"pages >= min && genre in genres"`): a parser on every platform, and 0008 rules it out.
- **One test for each call, chained**: thirteen filters would nest thirteen deep, or need a new kind of bind.
- **A bind whose value is another bind** (a pipe): a second way to compose. A composition's setting already names a step.
- **`kept` by keys worked out per item**: there is nothing that works out keys from fields, so this needs the same new operation.
- **A helper that joins sort and filter** (`grid-rows` made wider): one card that does everything, and hard to prove.

## Consequences

- The `table` atom keeps each row and cell whose block stays, and places what it holds itself. Before, any change to its cells made every row again. Where the browser has `moveBefore`, a sorted row moves without its blocks being drawn again.
- `count`'s card says `orGroup`, so IR317 still refuses words or a yes or no.
- `bun run state-cost` holds one filter change on 350 records and 20 columns to a budget.
- A whole list page can be written from the registry: see the sample page in `tools/state-cost/list-page.ts`.
- Four helpers are new (`where`, `sorted`, `values`, `read-number`), `count` is wider, and each has code and cases on the web. Other platforms write the same.
- A site that declares a helper with one of these four names must drop it from its `helpers.json`, since the release now ships it.
- Numbers typed with a comma for the point, such as `1,5`, do not read. A reading of typed numbers by language is left for later.
- Word order comes from the platform's own collation, so two platforms may differ on rare letters.
- Open: grouping a list, "any of these tests", and a search over several fields at once.
