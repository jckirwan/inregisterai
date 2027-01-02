# 0255. A tree renames rows, takes tags away, and takes a branch as the answer

**Status:** Proposed, 2027-01-02. Widens [0198](0198-a-tree-drawn-from-data-is-one-atom.md). Changes row 36 of [0165](0165-the-whole-list-of-behaviours.md) and a line of [0197](0197-lists-say-more-and-take-more-keys.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms.

## Context

A tree could choose, tick and move rows, and stopped there. People rebuilding trees, cascaders and tree selects needed a row renamed where it stands, the way down to a chosen row, a branch that can be the answer, a limit on levels, and a button on each tag of a tree's field. A button cannot stand inside the button that opens a tree, and a composition cannot reach into an atom's rows or its field.

## Decision

These are settings of the `data-tree` atom, each off unless asked.

- `rename`: a button under the tree, its words `renamebutton`, puts a box in the row last pressed. F2 and a double press on a row do the same. Enter or leaving it keeps the words, Escape does not. It raises `rename` with the rows. A link row, a row that is off, a field and a tree of data keys are not renamed.
- `select` and `tick` also raise `path`, the values from the top down to the row, and `paths`, one for each row chosen or ticked.
- `choosebranch`: a press or Enter on a branch chooses it as it opens it.
- `depth`: how many levels are shown. Rows below it are kept, and handed back as they came.
- `removelabel` and `removed`: each ticked or chosen row is a tag in the field with a button that takes it away. The field is then a box holding the tags and the control, as a text field's box holds what stands at its start.
- `expandicon` and `collapseicon`: the arrows of a folded and an open branch. `openicon` stays the symbol of an open branch, beside `branchicon`.

### What this changes

- **An atom draws two more controls.** The button on each tag of a tree's field and the rename box widen [0068](0068-no-atom-draws-a-control-it-does-not-keep.md): the atom draws and keeps them, as no composition can reach into its rows or its field.
- **A double press also renames.** See [the double press](#the-double-press).

The code for renaming and tags is its own chunk, loaded when a tree first says `rename` or `removelabel` (as long rows are, 0213).

## The double press

Row 36 of 0165 leaves a double press out, and 0197 turns down editing that needs one: nobody can find it, and on a phone it fights the browser's own zoom. Renaming does not need it. One press on the button is the way in, and the check asks for its words, so no tree renames by a gesture or a key alone. The double press stays as an extra for a mouse, as the resize handle keeps one beside its keys (0200).

## Consequences

A server draws the field without the tag buttons, since nothing can press them before the page wakes. With `foldby: arrow`, a press or Enter on the words of a ticked tree's branch ticks it, which is what the setting always said.
