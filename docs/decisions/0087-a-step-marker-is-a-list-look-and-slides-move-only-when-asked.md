# 0087. A step marker is a look on the list, and slides move only when asked

**Status:** Accepted, 2026-12-23, with the merge of #371. Builds on [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), [0055](0055-looks-for-slotted-content-on-atoms.md) and [0062](0062-the-product-ships-atoms-and-recipes.md), and keeps [0017](0017-accessibility-proved-by-tests.md)
**Box:** Components: atoms, behaviours and the behaviour registry, recipes

## Context

Rebuilding components from other libraries (#341) left a step marker and carousel motion with no way to say them. A button cannot draw a number in a ring or a line to the next step, and no behaviour moves through slides.

Two other items of #341 needed nothing new. The switch already takes Enter as well as Space. A list of choosable items is a `list` of kind `bare` holding checkboxes: it already carries `list` and `listitem`.

## Decision

Both come through the service: each is found with `find`, registered at the one door and followed live. No new atom and no new brand setting.

### The step marker is a look, not an atom

- `list` takes `look: "steps"`, one more name on its closed list (0055). Every item is a button, and the check refuses anything else (IR183). Each button says its number in a ring before its words. A short line in the brand's line colour joins two steps. The ring of the current step is filled. CSS draws the number and the line.
- A done step is said outright: the button takes `done` and draws the brand's check in place of its number. Nothing is guessed from a symbol (0053): a button that shows a check for another reason is not done.
- A check is only a picture, so a done button takes `donelabel` and says it after its words, out of sight. The check refuses one without the other (IR136). The words sit on the button, so the list adds nothing to the blocks placed in it (0055).
- `aria-current="step"` comes from `mark-current`, as before.
- The `step-marker` recipe is buttons in that list. The page says which steps are done: a step a person has passed is not always done.

### Slides move only when a person asks

- A `slides` behaviour shows one item of an atom at a time. A press on the buttons a use names, or a swipe, raises `move`, and the page sets `current`. The slide that comes in slides from that side.
- Nothing moves by itself unless `playing` is true (WCAG 2.2.2). The `carousel` recipe starts it false.
- The check refuses a `playing` that nothing can set back to false, such as `true` typed in (IR153). A button that turns the value over now counts as such a way.
- The buttons for previous, next and play are settings a use must give. So a swipe is never the only way (2.5.1, 2.5.7). Each of those parts must be a button: the check refuses words or a link (IR151). A behaviour card says which of its parts are pressed with `press` on the read, and the same rule holds for `fold-when-narrow`, `pick-option`, `menu-role` and `dialog-role`.
- A moving carousel waits under the pointer and while focus is in the slides or the previous and next buttons. It waits the brand's `--notice-time` on each slide, the time a brand already gives a person to read, so it is never under 5 seconds (IR524).
- For a person who asked for less motion there is no timed move, no slide and no play button. A swipe still changes the slide, at once: it moves only when they move it.
- The `auto-playing-carousel` stays left out. `carousel` is no longer one of its other names.

## Consequences

- The atoms stylesheet grows by the classes of one look.
- The check cannot tell that the button named as next is the one a person reads as next. The recipe is the safe way.
- The lines between steps run along a row. There is no upright step marker: no page needs one yet.
- A carousel shows one slide at a time, with no row of dots: nothing has needed them.
