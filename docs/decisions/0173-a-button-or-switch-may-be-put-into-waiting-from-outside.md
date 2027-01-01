# 0173. A button, switch or download link may be put into waiting from outside

**Status:** Proposed, 2026-12-31. Changed by [0196](0196-buttons-links-tags-and-marks.md).
**Waits for:** the maintainer's yes at the merge.
**Box:** State: effects and timing; Components: atoms (`button`, `switch`, `outside-link`, `busy`)

## Context

[0083](0083-marks-in-a-long-list-a-pressed-symbol-waiting-and-a-card-off-screen.md) left out a `waiting` setting: a button whose press runs an action waits by itself, and a second way to say it is a choice a tool could get wrong. That holds for the press. It does not cover work a press did not start: a file still being made, a save started by another part, or a site that saves from its own code.

## Decision

- `button`, `switch` and `outside-link` take `waiting`, a boolean, bound like any other.
- A waiting button is held as it is during its own action: presses are ignored, focus stays, and after the brand's wait it says `aria-busy` and `aria-disabled`, with the spinner over its words. Its width does not change.
- A waiting switch says `aria-busy` and `aria-disabled`, ignores presses, and a ring turns round its knob. A waiting link is not followed and shows the spinner over its words.
- The spinner stands still for a person who asked for less motion, as every spinner does.
- `busy` takes a `tone`, a step of the tone scale.
- A press that runs an action still waits by itself. `waiting` is only for work started elsewhere, and the setting's words say so.

## Turned down

- **A named step that starts and stops waiting.** It would be state the page cannot read back. A bound boolean says what is true now.
