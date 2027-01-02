# 0310. A plot's axes take the brand's room and may be drawn

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: four settings. Components: the `plot` atom.

## Context

A chart rebuilt from another kit stood in the wrong place inside its own box. The plot keeps as much room for its axes as their words ask for, and kits keep a set room. It had no axis line, its grid lines were never dashed, and a line over time began half a step in from the axis.

## Decision

- A brand may set `--plot-room-start`, `--plot-room-end`, `--plot-room-top` and `--plot-room-bottom`, the room a plot on axes keeps at each side. Left unset, the words decide, as before. The room is the brand's, so a brand's charts line up with each other.
- `plot` takes `axisline`, a line up the side and along the bottom with a tick at each figure and label.
- `plot` takes `griddash`, which dashes the lines behind the marks.
- `plot` takes `flush`, which stands the first and last rows on the ends of the axis. With a bar series it does nothing, since a bar needs a place of its own.
- A plot's own width, height, key and size of words were settings already: `maxwidth`, `minheight`, `keyplace`, `keyalign`, `iconsize` and `size`.

## Options weighed

- **A room setting on each plot, in space steps.** Rejected: the room a chart keeps is a look of the whole brand, and the space scale has no step for 65px without moving every other gap.

## Consequences

- No chart that is drawn now changes.
- Series still differ by pattern, dashes and shape as well as colour. Nothing here turns that off.
