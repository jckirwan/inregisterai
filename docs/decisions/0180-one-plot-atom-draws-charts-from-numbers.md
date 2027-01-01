# 0180. One plot atom draws charts from numbers

**Status:** Proposed, 2026-12-31. Changed by [0203](0203-a-plot-draws-more-looks-and-can-be-zoomed.md): more looks, zoom and pan
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms. Changes one line of [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): a chart is no longer left to a company's own block

## Context

0053 kept charts, pivot tables and a scheduler out of composition. A rebuild of other kits' components showed what that costs: the largest group of things a tool could not build was charts, so a tool writes its own drawing, with its own colours, no keys and no words a screen reader can reach. That is the drift this product exists to stop.

A chart cannot be a composition: nothing places a part by a number. So it is an atom or it is not there at all.

## Decision

- **One atom, `plot`.** It draws bars, points, lines and areas on one or two axes, stacked, grouped, across or bare, with reference lines, a range from another field (so a candlestick's body and a range bar) and a size from another field (bubbles). `look` also draws a pie, a donut ([0181](0181-a-ring-look-and-slices-of-a-whole.md)) or a grid of cells.
- **Figures are data, words are content.** `rows` is bound from content or an answer. Each series names its field. A series is named by `nameone` to `nameeight`, a reference line by `lineone` to `linefour`, so a translation reaches them.
- **Data colours only**, `data-1` to `data-8`, which every brand holds at 3 to 1 against the page. No new setting and no new colour pair.
- **Never colour alone.** Each series has its own pattern on bars and slices, its own dashes on a line and its own shape on a point.
- **A table of the same figures** is in the block for a screen reader. The drawing is hidden from it.
- **One stop for Tab.** The arrow keys, Home and End go through the rows and a note says each row's figures. Escape takes it away. A pointer shows the same note, and the note can be pointed at.
- Numbers and dates are written by the formatters' code, for the page's language.
- The drawing is SVG made by the atom. No library. It is drawn once the browser has measured the box it goes in, so it is never drawn at one size and then again at another. A site loads the code only if a page uses a plot.

## What was weighed

- **An atom for each kind.** Eight atoms that share the axes, the keys and the table. One atom with a kind per series also gives a mixed chart.
- **A library behind the atom.** Its looks would not be brand settings, and its weight would be on every page with a chart.
- **A table atom beside the drawing.** It takes a block for each cell, so a composition would have to repeat the rows twice and keep them the same.

## What is not built

Sankey, radar, radial bars, sunburst and tree maps, zoom and pan, a toolbar, an export, and a press on a mark that raises an event. Each needs a shape or a job this atom does not have. A company may still register its own block for them.
