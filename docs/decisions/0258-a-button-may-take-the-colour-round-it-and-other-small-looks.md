# 0258. A button may take the colour round it, and other small looks

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms

## Context

Rebuilding bars, bubbles and navigation from config fell short in small places. A text button on a filled bar kept the brand's own colour, which the check rightly refused. A brand with little room in its buttons left two lines of words at the edges. A button could hold a picture but not a person's circle, and the current link could only be marked one quiet way.

## Decision

- **`inheritink`** on a text button or its icon alone draws it in the colour of the words round it, with no box. Under a pointer the words are underlined and an icon alone is edged, so the fill is never changed. The check holds nothing of its own for it, as the words round it are already held.
- **`paddingblock`** may be given to any button. It takes the place of the brand's room above and below. The least height stays.
- **A button's picture slot** takes one `image` or one `avatar`.
- **`currentmark: solid`** on a button or link fills the current one with the action colour.

## Consequences

No card that passed before is refused. Any blocks at all inside one button are still not taken: a card whose button has `cover` presses as a whole.
