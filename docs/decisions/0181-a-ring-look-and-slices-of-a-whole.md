# 0181. Progress and meter take a ring look, and a plot draws slices

**Status:** Proposed, 2026-12-31. Changed by [0204](0204-bars-rings-spinners-placeholders-a-qr-code-and-a-watermark.md)
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms. Changes one line of [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): pie and donut are no longer left to a company's own block

## Context

A share of a whole is often drawn round: an upload as a ring, a gauge as an arc, a budget as a donut. `progress` and `meter` were straight bars only, so a tool drew its own.

## Decision

- `progress` and `meter` take `look`: `bar` (as before), `ring` or `arc`. The browser's own element stays in the block, so a screen reader hears what it heard. The ring is drawn beside it.
- `words`, from content, sits in the middle and is what a screen reader says for the value.
- `width` is a step of the media scale. The line's thickness is the brand's `--meter-height`. Colours are `fill`, the brand's line colour for the track, and the danger colour where a `meter` would warn.
- With no value a ring turns, and stands still for a person who asks for less motion.
- **Pie and donut are looks of `plot`** ([0180](0180-one-plot-atom-draws-charts-from-numbers.md)), not of `meter`: they have several parts, a key and a table. A donut takes words in its hole.

## What was weighed

- **A ring atom.** It would be a second way to say the same value, with a second set of names for it.
- **A ring drawn by the stylesheet** on the block. It needs more rules in every site's stylesheet, and draws no rounded ends.

## What is not built

Steps drawn round, a ring round a button, and several rings one inside another.
