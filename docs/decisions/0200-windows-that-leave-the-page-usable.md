# 0200. A window may leave the page usable, be sized and be moved, and disclosures take a few more looks

**Status:** Proposed, 2027-01-01. Built for the web. Changed in part by [0240](0240-a-window-that-leaves-the-page-usable-is-left-by-a-press-and-more.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms and behaviours. UI config and brand. Changes row 43 of [0165](0165-the-whole-list-of-behaviours.md)

## Context

A rebuild of other kits' windows, panes and accordions from settings alone fell short. A window always took the page away. A sheet rested at one height. A panel could not be moved. A scrim had one look for the whole brand.

## Decision

- **Overlay `modal: false`.** The dialog is shown, not made modal. The page stays usable and another window may open. Escape anywhere closes it, so what has focus can always be uncovered (WCAG 2.4.11). It takes focus back only when it holds it. `trap-focus` holds nobody in it. It is never opened by the early script.
- **Overlay `backdrop: scrim` and `bare`.** A window with no surface stands only on the scrim, whose words are already measured over anything.
- **Overlay `giveway`.** It moves aside while another window is open over it.
- **Sheets.** `fit` and a width step work at the top and the bottom, and a height step is a height it rests at.
- **`resize-parts`** also sizes a window from its free edge, rests at named `points`, folds a part with `collapsible`, takes a share of its group with `ofgroup`, resets by a double press as well as by Enter, and says `resizestart` and `resizeend`.
- **`move-panel`.** Row 43 left this out because a drag was the only way to place a panel. Here the arrow keys move it, and one press takes it to each corner, so no drag is needed (WCAG 2.5.7). It stays in the window, and Escape closes it.
- **Disclosure** takes `arrowplace`, `look` (`filled` or `nested`), `region` and `keepopen`. Under a pointer its words may be underlined, by the brand.
- **Covering.** A stack with `wash: scrim` takes `scrim: light`, `scrimfade` and `backdropblur`. A layer with `waiting` puts what it holds out of reach while a cover is over it.
- **`disclose`** says `settled` when it has finished opening or closing. How it moves is in [0201](0201-motion-focus-timing-and-showing-parts.md). **`open-at-last`** takes `itself`. **`hold-page`** takes `popover`.

## Weighed

- **`popover="manual"` for a window that leaves the page usable.** It keeps the top layer, but the motion and the styles read `[open]`.
- **A second behaviour for sheet snap points.** It would repeat the keys and the drag of `resize-parts`.
- **A height that slides.** Only `transform` and `opacity` are animated, so `disclose` slides the part with `translate`.

## Stays refused

- Tab roles on an accordion. It is not a set of tabs, and a screen reader would be misled.
- One element left usable while a modal window is open. The browser puts everything outside out of reach. A window with `modal: false` leaves all of it usable.
- A reset by double press alone, and a pixel size on a pane.

## What is lost

A window with `modal: false` stands over the page, so it may cover what a person was reading until they close or move it.
