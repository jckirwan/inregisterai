# 0261. A plot draws list rows, bullet marks, banded cells and a hatched fall

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms

## Context

Rebuilding charts with `plot` left four things that could not be drawn: same-size cells told apart by shade, thin plain bar rows like a list, a value and a target over ranges in each row, and a solid candle body on a falling day.

## Decision

- **`shade: bands`.** Every cell is one size. Its figure falls in one of four bands, and each band has its own pattern and strength, which the key says. Cells of one size told apart by tint alone still need their figures ([0203](0203-a-plot-draws-more-looks-and-can-be-zoomed.md)).
- **`barfill: soft`, with `across` and `valueplace: inside`.** A bar is a light tint with a line round it in its data colour, which is what holds 3 to 1. The row's name stands at its start and its figure at its end, straight on the bar.
- **`rowheight`, a step of the space scale, with `across`.** The plot is as tall as its rows. It and `minheight` are not both given.
- **`nokey` also on axes.** The key goes only when one series is drawn. With more it stays, since it is what names them.
- **A series with `narrow` or `kind: mark`.** A narrow bar lies over the other bars of its row. A mark is a short line across the row. With stacked ranges these make a bullet chart.
- **`fallfill: hatched`.** A bar that fell is solid in its fall colour and hatched, and the bar that rose is plain. A thin bar is a solid line, and one stacked with a wider bar falls when that bar does.

## What was weighed

- **Two solid colours for up and down.** Refused: colour would be the only thing that says which way a day went.
- **A tint alone in small cells.** Refused for the same reason. A pattern for each band says it without colour.
- **A bullet atom and a list of bars atom.** Both draw rows of figures, which is what `plot` does.
