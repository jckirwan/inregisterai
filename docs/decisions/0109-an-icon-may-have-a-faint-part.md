# 0109. An icon may have a faint part

**Status:** Accepted, 2026-12-26, with the merge of #394. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** UI config and brand: assets registry; Components: atoms (`icon`)

## Context

A two-tone icon set draws some parts fainter than others. Such a set was refused (IR801) because `opacity` is not one of the few attributes an icon may use. The list is there so registered SVG cannot run code or reach outside itself ([0015](0015-agnostic-icon-atom.md)). A plain number does neither.

WCAG 2.2 1.4.11 asks 3 to 1 of the parts of a graphic needed to understand it. A faint part may fall under that, and the check cannot know which parts carry the meaning. One icon is also used both as decoration beside words and alone on a button.

## Decision

- A part of an icon may have `opacity`, a plain number from 0.2 to 1.
- An icon with a faint part has at least one part at full strength, in the colour of the words, which the floors already hold. A group does not count.
- Colours stay as they were: `fill` is only `currentColor`.

## Consequences

- An icon that passed before draws as before.
- The check cannot see that the full-strength part is enough to tell the symbol by. A set whose meaning is all in its faint parts is a poor set for a button with no words.
