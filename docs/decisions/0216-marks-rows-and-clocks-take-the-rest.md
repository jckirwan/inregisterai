# 0216. Bars, rings, plots, calendars and tree rows take what was left

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours. Changes [0198](0198-a-tree-drawn-from-data-is-one-atom.md) and [0204](0204-bars-rings-spinners-placeholders-a-qr-code-and-a-watermark.md).

## Decisions

1. **A straight bar takes a `width` step**, and `valuewords` says its value in the page's own words.
2. **A time that runs down is a behaviour raising what a bar or a ring shows.** `time-left` already did. `timed-dismiss` now does too, with `counted`. Both take `paused`, so a button can hold the time (WCAG 2.2.1). No new atom and no animation of its own.
3. **`thickness` on a donut and radial bars.** The step's width is read from the page only where one is named. A server draws the usual ring, and the browser draws again.
4. **Plain bars write their row inside** with `valueplace: inside`, and a grid of cells writes words over chosen columns with `columntop`.
5. **The looks of a plot that are not axes, slices or cells are loaded when first asked for.** The box of a plot has its height from the start, so nothing moves. What a server drew stays until they come. A server has them from the start.
6. **A month's weeks share a `boxheight`** and are never less than their events need. `cut` keeps an event's title and time to one line each, whole again under the pointer and in focus, and always whole to a screen reader.
7. **The chosen number on a clock face is written in a filled thumb.**
8. **A row of `data-tree` can end in any block**, from the slot `ends`, matched by `endrows`. The row is named by its own words. Where the block at its end shows words, the row is named by all it shows, so the name holds what is read on screen. Tab goes into the block of the row in hand only, so the tree is still one stop. A tree opened from a field has none, since the keys stay on the field.
