# 0230. A sideways unfold, and the line a list of contents reads by

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours

## Decisions

- **`disclose` takes the motion `unfold-across`**, from the start side. It is a scale, so nothing is laid out again. `settled` already says when the motion ends.
- **`mark-in-view` takes `line`**: `top`, `third` or `middle`. It is a named step, not a typed offset.

## Still turned down

- **A list of contents read from the page's headings**, as [0208](0208-rows-parts-joined-and-scrolling-to-a-place.md) says. The page draws the parts and the list from one list.
