# 0318. A standing list may open with its chosen row at the top

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: the `pick-option` behaviour and the `option-list` recipe.

## Context

A list that scrolls always opened with its chosen row in the middle. A column of hours that opens with the chosen hour first could not be built.

## Decision

`chosenat` is `middle` or `top`. Left out, the middle, as before. It is where the row stands as the list opens. The keys keep the focused row in view as before.

## Consequences

- No list that is drawn now changes.
- Near the end of a list the row stands as high as the scroll allows.
