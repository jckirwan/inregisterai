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

- **A marked slice never stands in the address, and every field of it, listed or not, is theirs.** A list of the visitor's own, searched and paged by its API, is two slices: page, size and order, which are pressed, in an unmarked slice with an address; what is typed, in a marked one. IR666 asks for the address only for what is unmarked. `past` carries a number from their answer, so such a list answers it with page 1. The check's refusals say this.
- **What is typed is theirs where it could outlast them** (IR670): words typed on a page that needs a signed-in visitor, into a slice that is kept in the browser or asked with, and words typed into a slice a visitor's own call is asked with. A press is not typing.
- **A marked slice named inside a kept, unmarked one is refused** (IR670). A kept slice is written whole.
- **A mark needs a visitor's session** (IR671). With none, no one signs out and nothing is cleared.
- **A page drawn from state, with no layer, goes by the same count.** The visitor's slice carries how many have left, and `drawPage` starts again when it moves, so a host cannot forget to.
- **A composition's event carries what its raise hands over.** A name the composition raises is heard from that raise only, never also from a block inside that names an event the same, so the check follows nothing else. A name it lists and never raises is the block's own event, passed on as before.

## Consequences

- A definition that passed before may now be refused. It was keeping a visitor's value past their sign-out.
- After sign-out the address may still hold the page number and the order the last person pressed. They say nothing about anyone.
- The trace errs towards refusing: a control that shows any of a visitor's data makes what it says theirs.
- A public question with an input is asked again after a sign-out. That is one call for each one on screen.
- **Not held: a site's own code that copies a value out by hand.** A component or an owner's code that reads a marked slice or a visitor's answer and writes it elsewhere, into its own storage, a module variable or an unmarked slice, is outside the definition, and the check cannot read it. Nor is a question such code still holds with the old value and asks again.
