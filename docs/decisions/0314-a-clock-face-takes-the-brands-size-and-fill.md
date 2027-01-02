# 0314. A clock face takes the brand's size and fill

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: six settings. Components: the `dial` atom.

## Context

A brand could set only the thumb a dial shares with the slider. A clock face had one size, no dot where the hand turns and no fill.

## Decision

- A brand may set `--dial-size`, `--dial-thumb` (never under 24px), `--dial-dot`, `--dial-surface`, `--dial-line` and `--dial-chosen-weight`.
- Where the face is filled, the check holds the numbers at 4.5 and the hand at 3 on the fill.
- A unit in the middle of a dial, such as degrees or minutes, was there already: the `valuewords` words with `showvalue`.

## Consequences

- No dial that is drawn now changes.
- The chosen number stands in a filled disc, so it never rests on weight or colour alone.
