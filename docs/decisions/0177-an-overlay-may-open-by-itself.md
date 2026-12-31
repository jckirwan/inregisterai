# 0177. An overlay may open by itself

**Status:** Proposed, 2026-12-31
**Waits for:** the maintainer's yes, at the merge
**Box:** Components: behaviours and the behaviour registry. State: effects and timing

## Context

Sites show an offer or a sign-up that nobody pressed for. The overlay stack opened a window only when a page asked from an event a person made, and no step may open a window late (IR161). So it could not be built.

## Decision

A behaviour, `open-by-itself`, sits on an overlay. After a short or long wait (brand settings), once the page is scrolled a quarter, half or most of the way, or when the mouse leaves the page at its top, it raises `due`. The composition answers with `open`. IR147 and IR161 stay as they are: a step still cannot open a window late, and `due` may only open the overlay it is raised on (IR192). So this is the one way, and it does nothing else. It changes one line of [0156](0156-when-a-step-acts-copy-share-and-focus-after-a-move.md), that a window never opens late: that still holds for every step, and this behaviour is the one exception.

The rules are held by the behaviour and the check:

- It is shown once to a reader, then not again for `days` (30 unless said), remembered on the device by its `name`, which the recipe takes from its title. So one offer on every page of a site is shown once, and a new title is a new offer.
- It waits while a person types in a field, while anything else is open over the page, and while the tab is in the background.
- It always has a button or step that closes it (IR193), and Escape. An alert may not open this way (IR194). It names a moment (IR195).
- Focus goes in as any window and back when it closes.

## WCAG

- A window that opens without a press is a change of context. 3.2.1 and 3.2.2 (AA) are about focus and input causing one, and neither does here. 3.2.5 (AAA), which wants such changes only on request, is not met, and the product does not claim it.
- 2.2.4 (AAA): it interrupts once, and never while a person types.
- 2.1.2 and 2.4.3 are met as for any window. There is no time limit, so 2.2.1 does not apply.

## Turned down

- **A `delay` on `open`.** It would let any event open anything late.
- **Opening again on every visit.** A person who said no has answered.

## Consequences

- Recipe `popup-offer` is the block to use.
- Leaving is seen only with a mouse. A phone and a keyboard need `after` or `scrolled`.
