# 0322. A button that shows the rest may stand in the last line

**Status:** Proposed, 2027-01-02. Built in the `unfold-cut` behaviour
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: behaviours
- Keeps: [0017](0017-accessibility-proved-by-tests.md), and the 24px floor for a target

## Context

Cut words often end in a "more" right after the ellipsis. `unfold-cut` put its button under the words.

## Decision

- **`unfold-cut` takes `inline`.** While the words are cut by a clamp of lines, room is held at the end of the last line and the button stands in it. The browser draws its own ellipsis before it. Every word stays in the page for a screen reader.
- **The button is no taller than the line, and never under 24px.** A taller one would cover the words above. It is a button in a line of words, so the brand's larger tap size does not apply to it while it stands there.
- **Open, it stands where it was put.** So does a button over a box folded at a height, which has no last line to hold room in.
- **The button keeps its place after the words** for the keyboard and a screen reader. Only where it is drawn moves.

## Consequences

Nothing changes for a page that does not ask.
