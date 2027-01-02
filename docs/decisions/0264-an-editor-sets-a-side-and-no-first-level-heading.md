# 0264. Rich text says which side a block is set on, and has no first-level heading

**Status:** Proposed, 2027-01-02. Adds to [0210](0210-text-code-marks-and-an-editor.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours

## Context

The editor's closed list of commands had no highlight, no way to clear formatting, no rule, nothing below or above the line and no way to set a block to a side. A writer expects each of them. A first-level heading was asked for too.

## Decision

- **The value gains two marks and one field.** A part may be `sub` or `sup`. A block may have `align`: `center`, `end` or `justify`. Left out, it starts where the reading does, so there is no `start` to store and no left or right. `rich-text` and the editor draw the same.
- **`format-text` gains commands** for them: `highlight` (the mark already in the value), `subscript`, `superscript` (never both on the same words), `clear`, `rule`, `align-start`, `align-center`, `align-end` and `align-justify`.
- **No first-level heading.** Level 1 is the page's own title. Rich text stays at 2 to 6, so a piece of writing cannot put a second title on a page.

## Weighed

- **A colour or a size typed on words.** Refused, as everywhere: a look is a named step.

## Consequences

- A value written with `align`, `sub` or `sup` is drawn without them by an older release, which keeps the words.
- A drawer of another kind that reads rich text may leave them out in the same way.
