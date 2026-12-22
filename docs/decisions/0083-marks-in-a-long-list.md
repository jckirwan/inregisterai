# 0083. Marks in a long list: a pressed symbol, waiting on a save, and a card skipped off screen

**Status:** Proposed
**Box:** Components: atoms (`toggle-button`, `button`, `card`); UI config and brand: the floors on `--pick-line`

## Context

A long table and a list of phone cards need small marks that stay pressed, such as a star on each row. A site that drew them had to write atoms of its own or reach into a button. Three of the gaps change how an atom behaves, so they are written down here (#368).

## Decision

- **The pressed mark may be the symbol's filled form.** `toggle-button` takes `icon`, by name from the brand's icon set, and `mark` takes `filled`: while pressed, the set's `<name>-filled` is drawn in its place, and there is no tick. The filled form is data in the assets registry, so a use names one symbol and cannot pair it with a wrong one. The atom draws the symbol itself, since a block placed in it is taken once and could not be swapped on a press.
- **Taking the fill away is a look that exists.** `wash: "clear"` with `outline: "none"` does it, so there is no new setting for it. Then the filled symbol takes `--chosen-line`, or `--pick-line`, both held to 3 to 1 where it is drawn.
- **Never colour alone.** The check refuses `mark: "none"` with a `wash` (IR136), a filled form a brand's set lacks (IR803), and one drawn the same as the outline (IR833).
- **A save has one way to be said for each case.** A button whose press runs an action is busy by itself: it ignores presses and, after the brand's wait, shows a spinner. A toggle button does the same with no spinner, since its state already shows the press. When the page or the app knows of the save some other way, `waiting` on either one says so: `aria-disabled`, presses ignored, focus kept, and nothing drawn differently. `disabled` with a `reason` stays for a control that cannot be used, and says why. A use cannot be both waiting and disabled.
- **A card may be skipped while it is off screen, only when asked.** `skipoffscreen` on a card sets `content-visibility: auto` once the card has been drawn, with `contain-intrinsic-block-size: auto` and the height it had, so the page's height does not move. It is off by default: paint containment clips whatever a card draws outside its own box, and a card that takes its width from what is in it would fold to nothing while skipped. It applies on screen only, so print draws every card. It is refused on a bare card and on the panel looks, which leave no room round what they hold.

## Consequences

- A brand whose icon set has no filled form of a symbol cannot use `mark: "filled"` for it until the set has one. The check says so.
- The symbol's name cannot be passed into a composition that marks it filled, since the check must know it (IR806).
- `--pick-line` is now held on the raised and overlay surfaces too.
- A toggle button whose press runs a slow action no longer takes a second press until the first run ends.
- A card off screen that changed width, after the window was resized, keeps its old height until it is seen.
