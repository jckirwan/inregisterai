# 0092. The check follows a visitor's value, and the page goes by the mark

**Status:** Proposed, 2026-12-23. Adds to [0060](0060-the-signed-in-visitor-and-the-gateway.md), [0073](0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md) and [0075](0075-a-sign-in-that-cannot-tell-says-so.md)
**Box:** State: API, UI only, the state registry (its door)

## Context

0060 empties what is marked `visitor` when the visitor leaves. Nothing made a definition mark the right things. A slice filled from a visitor's answer and left unmarked stayed after sign-out, and a kept one opened for the next person.

The page tried to work this out for itself, by following copies from one slice to another. Each fix left another route: a value in kept storage, an argument a page or a composition hands on, a site's own component asking with it. A browser sees values arrive, not where they came from. The definition says where they can go, and the check already follows it for addresses (IR661).

## Decision

- **A slice that can be given a visitor's value says `"visitor": true`, or the change is refused** (IR670). The check follows the value through `sets` and `runs`, event args on pages and compositions, local values, raises, and the answer of a call asked with a visitor's value, whether in `args`, in a page's `input` or in the named fields sent from the page. The fix it gives is the line to add.
- **The page goes by the mark and nothing else.** An answer is a visitor's when its call is theirs, or its input reads a marked slice. No copies are followed in the browser.
- **When a visitor leaves or changes, the cache forgets every answer of a visitor's call, and every answer asked with any input, whoever asked.** No caller says which answers are theirs, so none can forget to. A public call asked with no input answers everyone alike and stays. One someone still listens to is asked again once the state has settled. A page's public rows stay on screen meanwhile.

## Consequences

- A definition that passed before may now be refused. It was keeping a visitor's value past their sign-out. A slice that is marked may not have an `address`, so the paging of a visitor's own list may not be in the address.
- The trace errs towards refusing: a control that shows any of a visitor's data makes what it says theirs, the page it was turned to included.
- A public question with an input is asked again after a sign-out. That is one call for each one on screen.
- **Not held: a site's own code that copies a value out by hand.** A component or an owner's code that reads a marked slice or a visitor's answer and writes it elsewhere, into its own storage, a module variable or an unmarked slice, is outside the definition, and the check cannot read it. Nor is a question such code still holds with the old value and asks again.
