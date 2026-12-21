# 0064. `alsoMakes` leaves out structural elements, and allows two named controls

**Status:** Proposed, 2026-12-20. Replaced by [0068](0068-no-atom-draws-a-control-it-does-not-keep.md): the tag and the image are recipes, and no atom lists a control in `alsoMakes`, but rich text's document links. Builds on [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) (only atoms are coded) and [0005](0005-one-door-guarded-by-the-check.md) (one door, guarded by the check).
**Box:** Components: atoms, the door (the check at the registry)

## Context

IR706 refuses an atom that draws an element another atom already is, so a company cannot roll its own button. Some atoms still need a native element the list covers: a code sample draws a `<code>`, a select draws `<option>`s, a figure draws a `<figcaption>`. The card says so in `alsoMakes`, each with a reason.

The field was first checked only for a reason that was not empty. So a company's atom could write `"alsoMakes": { "button": "..." }` and pass, which reopens the hole `examples/mistakes/atom-rolls-a-button.json` shows closed.

## Decision

- `alsoMakes` is for **structural** elements an atom must draw itself: `p`, `li`, `code`, `figcaption`, `option`, `label` and the like. Said once on the card, with why.
- A **control** is an element a person operates: `button`, `a`, `input`, `select`, `textarea`, `summary`, `details`. A card may list one in `alsoMakes` only if it is a card of the product's own base. The check refuses it on any other card (IR715), with a fix that says to make it from the block that is already that control.
- The only controls allowed today:
  - the **tag** atom's remove button;
  - the **image** atom's link to its full size.
- These two bend 0053, which says an atom keeps one control. They are meant to become recipes: a tag made of the tag atom and an icon button with a remove event, and an image inside a link. The follow-up is tracked in the issue named in the pull request. When both are recipes, the exceptions go and IR715 refuses every control in `alsoMakes`.

## Consequences

- A company's atom cannot get a button, link or field past the door by giving a reason.
- A new control in the product's base needs a record that replaces this one, not a quiet card change.
- The base is told apart by where the card sits (`blocks/` in the product's definition). A company that keeps its own cards there is held to the same rule only if its definition is not the product's; this is a weak line, and is why the two exceptions should go.
