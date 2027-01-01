# 0235. A drawn list and typed words take more of a field's shape

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms, the block registry and the behaviour registry

## Context

Rebuilding fields of other kits left needs that settings can meet, with no new atom.

## Decision

- **A field's own label takes a tone** (`labeltone`), so an error may colour it and the name is still said once.
- **A row with `look: field` is one field's box.** `listbox-select` takes it with `framed` and a slot `end`; `combobox` takes `start` and `end` inside its field's own box.
- **A button draws `chips`** in place of its words, which stay as its name. `listbox-select` fills them from what is picked.
- **A row a site draws goes in an option's `content`.** It is inert and hidden from a screen reader: the label and description are what is read, matched and put in a field, so nothing is said only by a picture, and nothing in a row can be pressed alone.
- **`text-field` writes money and percent** (`format: money` with `currency`, and `percent`) with the sign where the page's language puts it. The value sent is the number alone.
- **A mask holds a literal `#`, `A` or `*` between apostrophes**, such as `'#'******`.
- **Signed words may be single pieces** (`signlook: tokens`). The field stays plain text, so a form, a screen reader and undo are as in any text area. The word being typed is still deleted a letter at a time.
- **`join-form` also tells** its atom when the form is sent or reset (`formsent`, `formreset`), and with no name it only tells.
- **IR136 reads a `match` on a setting the use writes out.** Only the answer that use gets can fight, so a composition may drop a part's setting when another is given.

## Consequences

- A token is not an element of its own, so it cannot hold a button or a picture. That would take a rich text editor.
- A mask written with apostrophes around `#`, `A` or `*` as marks would now read as one literal. None is known.
