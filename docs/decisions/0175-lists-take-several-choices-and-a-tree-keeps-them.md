# 0175. Lists take several choices, and a tree keeps what is chosen

**Status:** Proposed, 2026-12-31. Changed by [0198](0198-a-tree-drawn-from-data-is-one-atom.md): a coded atom now draws a tree from data.
**Waits for:** the maintainer's yes at the merge.
**Box:** Components: behaviours, the atom `option`, recipes

## Context

A list could keep one value only. An option held words and nothing else. A tree moved focus but kept nothing. A rebuild of other kits' components met all three.

## Decision

- **No new atom and no new behaviour.** The behaviours that exist read a little more.
- **A behaviour may read a list of words** (`"type": "list"`), such as the chosen values.
- **Several choices.** `pick-option` and `active-descendant` take `multiple` and `chosen`. The list says `aria-multiselectable`, and `aria-selected` says what is chosen. In a combobox the active choice is drawn with an edge, apart from the chosen ones.
- **A list may stand on the page.** `pick-option` without `by`, in the recipe `option-list`.
- **An option may hold** an icon, a second line and a size step. A disabled one is reached and read, cannot be chosen, and always shows its reason ([0024](0024-per-use-looks-are-named-steps.md)). The browser's own list shows words only, so the check refuses the rest there (IR162).
- **A title over a group** is a text first in an `option-group`. It is not counted, filtered or moved to.
- **Keys.** Page Up and Page Down in lists and menus. A list opens at its chosen choice. `tabtakes` and `openonfocus` are choices, off by default.
- **A tree keeps what is selected and ticked** (`tree-keys`: `select`, `selected`, `tick`, `ticked`). Ticking a branch ticks all in it, and a part-ticked branch says mixed.
- **A row with other controls is the tree item.** A `row` that holds a button and a link, a button or a field is the item, named by its first button. Only the current row's controls take Tab. Buttons beside an item are not allowed in a tree, so the row has to be the item.
- **A `button` has a `value`**, so a tree can say which row was chosen. The stack has a `tree` look, which draws what is selected and ticked.

## Weighed

- **A coded tree atom that draws any depth from data.** Turned down here. A block may not hold itself ([0066](0066-atoms-blocks-and-pages.md)), and a tree atom would draw its own rows, which the page could not reach. The page nests branches to any depth.
- **A new behaviour for selecting.** It would share the tree's keys and roles with `tree-keys`, and one owner per key forbids that.

## Stays refused

A disabled choice with no reason. Filtering what is typed. Masking is [0171](0171-a-field-may-shape-what-is-typed.md)'s.
