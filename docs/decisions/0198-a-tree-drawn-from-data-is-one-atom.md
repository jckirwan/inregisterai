# 0198. A tree drawn from data is one atom

**Status:** Proposed, 2027-01-01. Changed by [0216](0216-marks-rows-and-clocks-take-the-rest.md), which lets rows of the atom end in blocks
**Waits for:** the maintainer's yes at the merge.
**Box:** Components: atoms, behaviours

## Context

A tree of any depth from data could not be built. A block may not hold itself ([0066](0066-atoms-blocks-and-pages.md)), and record 0175 turned down a coded tree atom because the page could not reach its rows. Columns for each level, a field that opens a tree, rows that move to a new parent and rows loaded as they open all need the rows as data.

## Decision

- **One new atom, `data-tree`.** It draws nested data, or a JSON object, as rows or as columns. It stands on the page or opens from a field as one combobox. The rule that a block may not hold itself stays.
- **The `tree` recipe stays** for a tree whose rows are blocks with controls of their own. The atom does not take blocks in its rows.
- **It is a tree, not a treegrid.** Roles are `tree`, `treeitem` and `group`. One stop of the Tab key.
- **In a field, focus stays on the field** and `aria-activedescendant` names the row in hand.
- **Moving a row never needs a drag.** Alt with the arrows moves it, and a press on its grip and then on another row does too. A move is said aloud with the site's words.
- **Bounds are named, not typed.** A row carries `at`, such as a time, and `first` and `last` mark rows outside them as unavailable, with a reason.
- **`tree-keys` gets two fixes.** A branch whose rows are all ticked says it is ticked, and ticking passes over disabled rows. A link in a tree is an item.
- **A press that chooses without folding** is `foldby: "arrow"` on the atom.

## Weighed

- **Letting a block hold itself over its data.** Every rule that walks a card would need a new end, for one shape of page.
- **A behaviour that builds rows.** A behaviour makes no element.

## Stays refused

A disabled row with no reason. Columns, icons or code named by the data.
