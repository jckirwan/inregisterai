# 0219. A rule that names one of the product's own classes needs no mark

**Status:** Proposed, 2027-01-01
**Box:** Components: atoms (the shared stylesheet)
**Waits for:** the maintainer to accept or refuse it at the merge.

Changes point 2 of [0076](0076-the-stylesheet-asks-for-one-mark-above-an-element.md). Its other points stay.

## Context

The atoms of 0.25.0 took the stylesheet from 215 KB to 312 KB, over its budget of 224 KiB. The budget stays. Each rule for a class said `:where([data-ir-atom],[data-ir-atom] *,&,& *)`, about 50 bytes on about 1,600 rules.

## Decision

1. **A selector that names the product's own says no mark.** That is a class with the `ir:` prefix, an `ir-` class or a `data-ir` attribute, outside `:not()`. Only the atoms write these names ([0045](0045-block-utilities-carry-the-ir-prefix.md)), so the name keeps the rule to them. The mark weighed nothing, so each rule weighs what it did.
2. **The reset and every rule that names none of these are written as before**, once for each scope.
3. **What neighbouring rules start with is written once**, at any length, and for the reset's pseudo-elements too. Rules with the same declarations say them once, when no rule in between writes the same kind of property.

## Consequences

- The sheet is about 224 KB, under its budget. The declarations, their order and what each weighs are the same.
- A host's element that carries one of the product's own names is now styled by it. Such a name is not a host's to use.
- A browser has less to test for each rule. `bun run sheet-cost` holds the cost.
