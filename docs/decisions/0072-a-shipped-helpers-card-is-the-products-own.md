# 0072. A shipped helper's card is the product's own

**Status:** Accepted, 2026-12-22, with the merge of #353. Issue #345. Narrows [0069](0069-a-small-set-of-named-operations-composed-through-args.md): its Consequences said `keepsShape` trusts the args. Everything else in 0069 stands.
**Box:** State: derivations; the check

## Context

A helper card says what a helper takes and gives back, and the check believes it. The code that runs is the product's, found by the helper's name. So a site could write its own card for `count`, say something else in it, and pass the check with a page that then drew something wrong.

Three helpers that keep the shape of their value also took anything as the part they put in, so a row could be added to a list of keys.

## Decision

- **A card with a shipped helper's name must say what the product's card says** (IR319). An exact copy is allowed, since a definition may hold its own copy of the cards.
- **What goes into a value is held to that value's shape** (IR311): the item `toggled` adds, the items `added` brings and the field `with-field` sets.
- **`plus` gives a whole number only when it must** (IR309): when `by`, `least` and `most` cannot be fractions. It stays inside a fixed set of numbers only when typed bounds hold it there.

## Options weighed

- **Let the site's card win.** The card would then promise what no code does.
- **Ignore the site's card without a word.** The writer would go on believing it.

## Consequences

- A site that copied the cards of an older release must copy the new `library/` folder when it upgrades, or IR319 says the cards differ.
- A site still cannot add a helper of its own (IR318) until there is a registry for helper code (#335).
