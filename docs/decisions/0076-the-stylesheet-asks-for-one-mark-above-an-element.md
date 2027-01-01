# 0076. The atoms' stylesheet asks for one mark above an element, and a site may keep the reset off what another script draws

**Status:** Accepted, 2026-12-23, with the merge of #363. Point 2 is changed by [0219](0219-a-rule-that-names-the-products-own-needs-no-mark.md).
**Box:** Components: atoms (the shared stylesheet)

Adds to [0045](0045-block-utilities-carry-the-ir-prefix.md) and the stylesheet of [0051](0051-several-parts-on-one-page.md). It keeps both: one stylesheet, scoped to the atoms, with the `ir:` prefix. Issues [#351](https://github.com/jckirwan/inregisterai/issues/351) and [#364](https://github.com/jckirwan/inregisterai/issues/364).

## Context

The stylesheet was kept to the atoms by one rule around all the others, `:where(ir-amount, ..., [data-ir-page])`, with each selector written as "this element or anything inside one". A browser tries a rule on every element the rule's rightmost part could be, and `:is(button)` or `*` hid that part or left it open. To test "inside one" it then walked up from the element, testing each ancestor against about 70 names. It did this for the host's own elements too. A page of 19,000 host elements with one small drawn part went from 18 ms to about 1,300 ms for one full style recalculation.

A browser passes over a rule at once when the rule needs one named thing above the element (an attribute, a class, an element name) and nothing there has it. It cannot do that for a list.

## Decision

1. **Every atom of the product, and `ir-page`, marks itself with `data-ir-atom`** when it goes on the page. The page drawer already marks the element it draws into with `data-ir-page`. A company's own block that a registry builds into its sheet is not marked, and is named by its element, as before.
2. **A rule with a class or a `data-ir` attribute keeps it rightmost**, so it is tried only on elements that carry it. `:is(.a>*)` around a single selector is opened, since the browser does not look inside for the class. Its scope is written `:where([data-ir-atom],[data-ir-atom] *,&,& *)`: the mark first and by its name, then `&` for a page and a company's own blocks. A browser reads a name faster than `&`.
3. **Every other rule is written once for each scope**, with that one scope above it: `:where([data-ir-atom]) button` beside `button:where([data-ir-atom])`. Each weighs what it weighed before. Nearly every element of a drawn page is inside an atom, and the mark's own selector finds that a step or two up. So every other one leaves out what is inside an atom, `:not(:where([data-ir-atom] *))`, rather than climb to the page's root to match it again.
4. **A site's atom puts `data-ir-no-reset` on an element it gives to another company's script**, and the reset does not reach anything inside that element. The classes still work there. Nothing else turns the reset off, and there is no setting for it.
5. **The selectors are written short where the browser loses nothing by it.** One `:not` leaves out both what is inside an atom and what is inside `data-ir-no-reset`. For an element name, the rule for the scope element says every scope once, `button:where([data-ir-atom],[data-ir-page])`. A rule for any element keeps one for each scope, so the browser can pass over it by the mark. Folding the element names into one `:is()`, putting the class rules' mark in the rule around them, and shortening that mark were each measured and each made some style work slower, so none is done.

## Consequences

- The same page restyles in about 23 ms, against 18 with no stylesheet. A list of the same size drawn by atoms takes about 42 ms, against about 770.
- The stylesheet and the runtime must be of one release, as 0051 already says: an older runtime does not mark its atoms, so this sheet would not reach them.
- An element named `ir-button` that the runtime has not upgraded yet carries no mark, so the reset reaches it only once the script runs. It draws nothing before then. HTML drawn on the server carries the mark already.
- Code that takes every attribute off an atom takes the mark too. The atom puts it back when it next changes.
- Inside `data-ir-no-reset` an atom loses the reset as well, so none belongs there. Inherited values, such as the font and the colour of text, still come down from above.
- Sorting a table of 24,300 elements takes about 138 ms of style work, against 1,564 with the 0.10.0 stylesheet and 30 with the brand settings alone. Two things the stylesheet reaches take most of what is left:
  - The brand's colours for selected words are set on every element of a drawn page, so the browser styles each one's selection too (about 50 ms). Setting them on the page alone would do in a browser that passes them down, but a host's own `::selection` rule would then win.
  - The reset asks each element whether `data-ir-no-reset` is above it, up to the top of the page (about 25 ms). Undoing the reset there with an important `revert-layer` is nearly free, but it takes the host's own styles for that content away as well, so it is not used.
- Naming the mark in each class rule makes the stylesheet about 42 KB larger, about 1 KB once compressed. Its budget goes from 200 to 216 KiB.
- `bun run sheet-cost` holds the cost, as a ratio against the same page with no stylesheet. `bun run state-cost` holds the style work of a sort, as a ratio against the same page with the brand settings alone.
