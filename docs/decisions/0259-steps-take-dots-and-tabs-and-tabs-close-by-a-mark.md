# 0259. Steps take dots and tabs, and tabs close by a mark

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours

## Context

Steps could not show a dot, tabs could not be drawn as steps, and a person could not close one tab from the tab itself.

## Decision

- A list with the steps look takes `stepmarker: dot`.
- A row takes `look: steps`: its buttons are drawn as steps with the marker over the words. With `select-one` they are tabs, so one may be switched off until it is reached.
- `remove-item` reads `mark`. The icon at the end of each item is then its close mark, and a press within 12px of its middle raises `dropitem`. Delete does the same, and each item says so with `aria-keyshortcuts`. The behaviour draws nothing and holds no words.
- The recipe `closable-tabs` uses it. The page keeps the list and adds or takes out tabs with `appended` and `dropped`.

## Consequences

The mark is part of the tab, so it is no control of its own to a screen reader. A person on a touch screen with a screen reader has no Delete key. A site that must serve them places a close button beside the row too.
