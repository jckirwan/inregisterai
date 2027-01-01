# 0183. Notices and a hugging bar may stand at any named place

**Status:** Proposed, 2026-12-31. Widens [0061](0061-a-toast-that-waits-for-the-reader.md) and [0113](0113-a-bar-may-hold-a-corner.md), which each fixed one corner. Changed by [0199](0199-what-opens-floats-and-stays-on-the-screen.md)

**Waits for:** the maintainer's merge of the change that builds it.

**Box:** Components: atoms; UI config and brand: one setting of the space scale

## Context

[0061](0061-a-toast-that-waits-for-the-reader.md) fixes notices in the bottom end corner. [0113](0113-a-bar-may-hold-a-corner.md) lets a bar hold the bottom end corner and says a corner at the reading start is not offered. A rebuild of other kits' notes, bars and floating buttons needed other corners and edges, and a distance from them.

## Decision

- A `stack` with look `notices` takes `pin`: any of the four corners or the middle of any of the four edges. Start and end follow the reading direction.
- A `bar` with `hug` takes `at` (start, center, end). With `stick` it names a corner or the middle of the top or the bottom.
- Both take `offset`, a step of the space scale, in place of the usual distance from the edge. No typed length ([0024](0024-per-use-looks-are-named-steps.md)).
- A floating button is a button in a hugging bar, as before. No setting on the button.

What is kept from 0113: one bar on each edge (IR128), the bar takes its own room at that edge so it covers nothing at the end of the page, the page keeps that room clear for focus (WCAG 2.4.11), and it lies under drawers, dialogs and toasts.

## What stays refused

- A bar on the middle of a side edge. It would cover what is beside it, and there is no room the page could keep clear for it. Notices may stand there because they pass.
- A panel a person drags anywhere ([0165](0165-the-whole-list-of-behaviours.md), row 43).
