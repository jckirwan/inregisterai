# 0083. Marks in a long list: a pressed symbol, waiting on a save, and a card skipped off screen

**Status:** Accepted, 2026-12-23, with the merge of #371. One consequence is corrected by [0093](0093-buttons-that-share-a-save-are-held-together.md). Added to by [0173](0173-a-button-or-switch-may-be-put-into-waiting-from-outside.md): waiting on work started elsewhere.
**Box:** Components: atoms (`toggle-button`, `button`) and the behaviour registry; UI config and brand: the floors on `--pick-line` and on a toggle button under a pointer

## Context

A long table and a list of phone cards need small marks that stay pressed, such as a star on each row. A site that drew them had to write atoms of its own or reach into a button. Three of the gaps change how an atom behaves, so they are written down here (#368).

## Decision

- **The pressed mark may be the symbol's filled form.** `toggle-button` takes `icon`, by name from the brand's icon set, and `mark` takes `filled`: while pressed, the set's `<name>-filled` is drawn in its place, and there is no tick. The filled form is data in the assets registry, so a use names one symbol and cannot pair it with a wrong one. The atom draws the symbol itself, since a block placed in it is taken once and could not be swapped on a press.
- **Taking the fill away is a look that exists.** `wash: "clear"` with `outline: "none"` does it, so there is no new setting for it. Then the filled symbol takes `--chosen-line`, or `--pick-line`, both held to 3 to 1 where it is drawn. With `mark: "filled"` they hold pressed or not. At first the pressed rule for the chosen fill and edge beat them, and the symbol was drawn on the chosen square.
- **With a tick, the pressed fill stays.** A tick button with a clear wash is a look with no fill until it is pressed, such as a ghost variant. Taking its pressed fill away would change what sites draw today.
- **One use can say the pressed state apart.** `pressedwash` (the wash scale) gives the pressed state a fill in place of the chosen one. `icontone` and `pressedtone` (the tone scale) colour the symbol not pressed and pressed. `iconsize` (the icon scale) is the name other atoms use; the scale gains a `tiny` step (`--icon-size-tiny`, 14px). No card types a colour or a size.
- **A tone is only taken where it is held.** `icontone` and `pressedtone` need `wash: "clear"`, `pressedtone` needs `mark: "filled"` and refuses `pressedwash`, and `mark: "none"` refuses `pressedwash` (IR136). A data colour there needs 3 to 1, since it colours a shape (IR513).
- **A light fill under a pointer is a brand's share.** `--toggle-hover-tint` lays that share of the button's own words colour over it. A share, not a colour, stays light on a dark area and on a chosen fill. The default is 0%. The check holds words, muted words, the chosen edge and every symbol tone in use on it, and the words of each dark area (IR505).
- **Never colour alone.** The check refuses `mark: "none"` with a `wash` (IR136), a filled form a brand's set lacks (IR803), and one drawn the same as the outline (IR833).
- **Waiting on a save needs no setting.** A button whose press runs an action is held by itself until it ends: it ignores presses, keeps focus and, after the brand's wait, says `aria-busy` and `aria-disabled`, with a spinner in place of its words. A toggle button now does the same, with no spinner, since its state already shows the press. A `waiting` setting was left out: in a definition every save is an action a press runs, and a second way to say it is a choice a tool could get wrong. `disabled` with a `reason` stays for a control that cannot be used, and says why.
- **The wait reaches through compositions.** A composition's raised event carries its own list of runs, and hands it to the event that asked for the raise. So the block that was pressed waits, however many compositions stand between it and the action. A raise still does not hold up the steps after it.
- **A card may be skipped while it is off screen, only when asked.** It is a behaviour, `skip-offscreen`, not a setting of the card: it draws nothing and does one thing (0053), and `find` turns it up by what it is for. It lets the card be drawn once, reads its height with a `ResizeObserver`, then marks it, and the stylesheet gives the mark `content-visibility: auto` with `contain-intrinsic-block-size: auto` and that height, on screen only. It is not on by itself: a skipped box cuts whatever it draws outside itself, and a card that takes its width from what is in it would fold to nothing. The check allows it only on a framed card (IR157). A panel a menu or popover places is in the browser's top layer, so it is not cut.

## Consequences

- A site that saves from its own code, outside an action, has no way to hold a button. It registers the save as an action.

- In a dark area a toggle button with no fill of its own takes the area's words for its words, and for a symbol in a data or disabled tone (0091). The amber is lost there, as success and warning colours are.
- Two buttons that share one save are not held together by this record. [0093](0093-buttons-that-share-a-save-are-held-together.md) adds the behaviour `hold-together` for them.
- A brand whose icon set has no filled form of a symbol cannot use `mark: "filled"` for it until the set has one. The check says so.
- The symbol's name cannot be passed into a composition that marks it filled, since the check must know it (IR806).
- `--pick-line` is now held on the raised and overlay surfaces too.
- A toggle button whose press runs a slow action no longer takes a second press until the first run ends.
- A card off screen that changed width, after the window was resized, keeps its old height until it is seen.
