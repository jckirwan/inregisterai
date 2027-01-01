# 0238. One box may stand for the boxes of a part of the page

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the behaviour registry

## Context

A box that ticks all the others worked only for one list given to one atom, such as a table or a list of choices. Boxes placed by a grid, or in several cards, could not report to one box above them.

## Decision

- **`tick-all` is a behaviour on a checkbox.** It names a part of the page, and stands for every box in it.
- **It presses each box as a person would**, so each raises its own change and the page keeps one way of knowing what is ticked ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).
- **A box that is off or read only is left as it is**, and is not counted.

## Consequences

- No atom grows a second way of holding a list of answers.
- The part must be one element. Boxes spread over unrelated places need one part around them.
