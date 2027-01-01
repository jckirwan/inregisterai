# 0187. Notes are a list in state that any part changes

**Status:** Proposed, 2026-12-31. Builds what [0061](0061-a-toast-that-waits-for-the-reader.md) left open: a region that stacks several notes from a list the page keeps Changed by [0201](0201-motion-focus-timing-and-showing-parts.md) and by [0211](0211-more-named-operations-and-page-state.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** State: UI only; Components: behaviours, the block registry

## Context

A toast shows one note that one place in a page owns. A site also needs any part of itself to raise a note with its own words, change it, and close it, with several waiting their turn. An action's `sets` could only replace a value, so nothing could add to a list or change one item of it.

## Decision

- **The notes are a list in shared state**, declared by the site like any slice. Each item is a group with a `key`. There is no second store.
- **Three list edits in an action's `sets`**, for a list of groups with a `key`:
  - `{ "$put": { "key": ..., ... } }` adds the item at the end, or replaces the one with that key where it stands.
  - `{ "$change": { "key": ..., ... } }` changes the fields given on the item with that key. When it has gone, nothing happens, so a late change cannot bring back a note a person closed.
  - `{ "$drop": "..." }` takes out the item with that key.
  IR362 holds an edit to the list's shape. A field left out of an edit, because the action was not given it, is left as it was.
- **Any part raises a note** by running the site's action, from a page's `on`, a composition's `on`, or the site's own code. The words are what the action is handed: content, a composition's words, or a value. They are kept as written, so a note raised in one language stays in it.
- **One region recipe, `notices`,** draws the list. It shows `limit` notes, three by default, and the rest wait in the list. A note's clock starts when it is shown.
- **A time each, by a named step.** `timed-dismiss` reads `stay`: `normal` (the brand's `--notice-time`, never under 5s), `long` (twice it), `longer` (three times) or `until-closed`. No time is typed. It also reads `of`: when that value changes, the time begins again, so a changed note can be read.
- Everything 0061 asks of a toast holds: a polite live region, a clock that waits for the pointer and focus, and a close button on every note.

## Weighed

- **A queue built into the product, with its own actions.** It would be a slice and names the site did not declare, against [0012](0012-state-slices-keys-and-owners.md).
- **The list helpers inside `sets`.** `added` cannot replace by key, and `sets` would take a second way of working out values.
- **A time in seconds on each note.** A use writes named steps, never a number.

## Consequences

- A slice that holds what is a visitor's own says `visitor: true`, so sign-out clears its notes.
- Still refused: a note that goes away with no way to read it again is for news a person can miss (0061). A message that needs an answer is a dialog.
