# 0069. A small set of named operations, composed through args

**Status:** Accepted, 2026-12-22, with the merge of #344. Issue #333. Builds part of the derivations box of [0054](0054-a-fourth-layer-content-language-and-region.md). Keeps [0008](0008-pages-are-described.md) (no inline expressions) and the named helpers as they are. Narrowed by [0072](0072-a-shipped-helpers-card-is-the-products-own.md) and widened by [0074](0074-filter-sort-and-search-a-list-by-named-tests.md). Its last point is replaced by [0084](0084-a-sites-own-helper-is-steps-not-code.md): a site may add its own helper. Changed by [0211](0211-more-named-operations-and-page-state.md).
**Box:** State: derivations (named helpers and `via`), and a composition's local state ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md))

## Context

While rebuilding components from other libraries from registrations only, two could not be written:

- A transfer list holds two lists and the keys ticked, as local values. "Move every ticked item to the other list" had no words. The list helpers were `toggled` (one key at a time), `moved` and `ordered`. Nothing kept, dropped or added many items at once.
- A stepper needs "this step is before the current one". There was no number compare, so the done marks came from a typed list of positions in content.

The same gap covers counts, sums, bounds, part of a list, and changing one field of a group. Two more one-off helpers would close these two cases and leave the next ten.

Two things were already there. Args are resolved as binds, and a bind in an arg may have its own `via`, so helpers nest. And a list of steps for one event runs in order, each reading the values as the step before left them. What was missing was a set of operations general enough to compose, and shapes that carry through them so the check can refuse a misuse.

## Decision

- **A small closed set of operations, each a named helper.** Lists: `kept`, `dropped` (the items whose key is, or is not, among `keys`), `added` (the items of `with` at the end, none twice), `keys`, `count`, `taken` (`from` a place, for a `count`), `total`, `at`. Numbers: `plus` (`by`, then held between `least` and `most`), `compare` (`is` one of `below`, `at-most`, `above`, `at-least`, `than` another). Groups: `at` (a field by `key`), `with-field` (`key` set `to` a value). Yes or no: `not`. These join `holds`, `holds-all`, `holds-part`, `toggled`, `moved`, `ordered`, `place-of`, `equals` and `match`.
- **Each is small enough to write in any language.** No operation takes a function, a pattern or a path. Each is a loop, a compare or one sum. Places count from 1, as `moved` and `place-of` do. A value left out is an empty list, 0, an empty group or not true, and every operation has a case for it.
- **One rule for which items are the same.** An item is known by its `key` field, as words, when it has one, else by itself. So `kept` with a list of keys works on a list of rows and on a list of keys alike.
- **They compose through args, and only there.** `{ "@local.right": "added", "with": { "@local.left": "kept", "keys": "@local.ticked" } }`. A step's value can come from two or more local values. The value of a bind stays a path: there is no pipe and no expression.
- **Shapes flow through them, so the check refuses a misuse at the door.** A helper card may give `value`, the shape it is passed; a bind whose value does not fit is refused (IR317). A card may say `keepsShape: true`, and then the bind gives the shape of its value: rows kept are still rows. `toggled`, `moved`, `ordered`, `kept`, `dropped`, `added`, `taken`, `with-field` and `plus` keep their value's shape. IR313 holds each worked case to `value` too; a case value of `null` stands for one left out.
- **For now a site combines the product's helpers and cannot add its own.** The maintainer chose this. A helper a site's `helpers.json` declares that the product does not ship has no code on any platform, so the check refuses it (IR318); the shipped names are `SHIPPED_HELPERS`, held to the web's code by its test. A new operation is a change to the product: a card, its cases and every platform's code, proved by the same test. The helpers reference (`docs/reference/helpers.md`) is generated from the cards.

The transfer move is three steps, `added` with `kept` into the target, `dropped` from the source, and the ticks set to `[]`. The stepper's mark is `{ "@props.active": "compare", "is": "above", "than": { "@step.key": "place-of", "in": "@props.steps" } }`.

### Rejected

- **One helper with an operator arg for everything** (`{ "op": "union" }`): one card hides many shapes, so the check could not say what each takes or gives.
- **A small expression language in a string** (`"left - ticked"`): a formula in a structure, which 0008 rules out, and a parser on every platform.
- **A pipe in `via`** (`"via": ["kept", "count"]`): a second way to compose beside args, with args that no longer say which step they belong to.
- **Two one-off helpers** (`move-ticked`, `before-current`): closes these two cases and leaves the next ones.
- **Operations that take a field path or a test** (`filter` by `"price > 3"`): a formula again, and hard to prove the same on every platform.
- **Typed generics in the card** (`returns: "T"`): more than is needed; `keepsShape` says the one thing these operations share.

## Consequences

- Transfer lists, steppers, counters, totals, pickers and forms that change one field can be written from the registry, with no code and no typed positions.
- The check now sees through a list helper. Setting kept rows into a list of keys is refused (IR309), where before `toggled` returned an open shape and nothing was held.
- Each platform writes twelve more small functions. The web's are in `packages/web/src/helpers.ts`, and the cases run in `packages/web/test/helpers.test.ts`.
- A worked-out value cannot be the first operand. When both sides are worked out, put the plain one first, as the stepper does, or keep one side as a local value set by an earlier step.
- `keepsShape` trusts the args: `with-field` does not hold `to` to the field's shape, and `plus` by a fraction keeps a whole number's shape. These are left for a later rule if they bite. Both now have a rule ([0072](0072-a-shipped-helpers-card-is-the-products-own.md)).
- **This narrows 0054 for derivations.** 0054 said a company can add its own of each kind. For helpers, that waits on a helper code registry ([#335](https://github.com/jckirwan/inregisterai/issues/335)): a site would register its own helper with one proved version per platform it targets, and the door would run the cases before accepting it. That needs its own record, a security review, since the code runs in visitors' browsers, and an answer for how it squares with 0053. Until then IR318 holds.
- Open: grouping, sorting by a field, and search over a list, which 0054 lists for derivations, are left for a later slice.
