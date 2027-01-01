# 0229. A side bar opens as a sheet, with one copy of its content

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours and recipes

## Context

On a small screen a side bar should leave the page and open over it. Drawing its groups twice, once in the column and once in a drawer, would put the same ids on the page twice ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).

## Decisions

- **`fold-when-narrow` takes `over`.** The open folded part is laid over the page from that side, with the brand's backdrop behind it. A press beside it or Escape asks to close it.
- **The same part is the sheet.** Nothing is copied or moved. `dialog-role`, which takes `active`, names it a dialog only while it is open. `trap-focus`, `hold-page` and `focus-restore` do what they always do.
- **`fold-when-narrow` raises `fold` once when first drawn narrow**, as well as on each change, so a page can draw what only a narrow screen needs.
- **With no button drawn it does not fold**, since nothing could bring the part back.
- **The `sidebar` recipe takes `narrow: sheet`**, and `side`, `boxwidth` and `surface`. Folding where it stands is still the default.

## Turned down

- **A drawer holding a second copy.** Two parts would answer to one id.
- **Closing the sheet on a press of any link in it.** A link to another page draws the page anew. A link within the page leaves the sheet open, and Escape closes it. This can be added if it is asked for.
