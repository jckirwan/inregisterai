# 0215. Looks for steps, menus, ribbons and boxes

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the block registry

## Context

Rebuilding navigation and boxes from config alone still fell short in small places: the current step could not take a tone, steps always wrapped, a menu could not open a submenu in line, a ribbon had no fold, and a box had no other fill under a pointer. Two settings sized the frame of an icon.

## Decision

- **Steps.** A list with the steps look takes `chosentone` for the current step, `thickness` for the lines and `overflow: scroll` to stay on one line.
- **Numbers in a line.** A list takes `kind: inline-numbered`.
- **Lists of options.** A stack with the options look may drop its panel (`edge: none`) and fill the chosen option (`chosenfill`, `chosentone`).
- **Boxes.** A stack takes `unseen` (drawn while focus is inside, so focus is always seen), `foldcorner`, and `hoverwash`. Under a hover or focus every word inside takes the wash's words, which the floors already hold on it, and the check reads the hover wash as an area like the resting one.
- **Marks.** A layer takes `circlemarks`, so a mark sits on the edge of a round picture.
- **One way to size an icon frame.** It is `boxwidth`, as on an avatar and every other box. `controlsize` on an icon, which was never released, is taken out. The symbol is sized by `iconsize`, and a site may add steps to it (0127).
- **Joined upright.** A row with the joined look takes `upright`.
- **Menus and side bars.** A stack with the menu look placed straight in a menu is a submenu open in line, and the arrows run through its rows while it shows. It is shown and hidden with `hidden`, as `disclose` does. `mark-current` marks the link in a current row that also holds another control.
- **Slides.** `arrowkeys` lets the arrow keys press what previous and next press. The buttons stay, so nothing rests on keys alone.
- **Brand settings.** `--pages-edge` edges every page link. `--sidebar-folded-width` holds a folded side at a width.

## Not decided

A dot in place of a step's number, and a place for the first unread, which the `first-unread` helper answers.
