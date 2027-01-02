# 0319. A falling bar may be solid beside a hollow rise

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `plot` atom.

## Context

A candle chart that draws a falling day solid could not be built. A falling bar was hollow or hatched.

## Decision

`fallfill: solid` fills the bar that fell and leaves the bar that rose hollow. Hollow and solid are turned round together, so colour never says it alone (0261).

## Consequences

- No plot that is drawn now changes.
