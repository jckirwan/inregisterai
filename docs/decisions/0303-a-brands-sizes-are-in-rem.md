# 0303. A brand's sizes are in rem

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config.

## Context

The product's own defaults wrote words, the room between things and the sizes of controls in px. A browser lets a person set
larger words, and a size in px does not follow it. Nothing said so to a person writing a brand.

## Decision

- The check refuses a size of words written in px (IR549), and its fix gives the rem value. A size of words is a step of the
  size scale, a setting floored as words, the words of a control size, or a setting that says `words` for itself. `clamp()`,
  `calc()`, `min()` and `max()` are judged by the lengths in them, and a `var()` where it ends. A floor such as `least` under
  [0082](0082-a-site-may-choose-words-under-12px.md) is not a size and may stay in px.
- `migrate` writes the sizes of words it drafts in rem, at the same size.
- The product's defaults, the neutral brand and the sample brands write words, room, and the sizes of controls, icons and marks
  in rem, at the size they had: 16px is 1rem.
- Lines, edges, focus rings, corners, shadows, blur, small motion and textures stay in px. So do the floors the check counts:
  24px for a target and 12px for words, read at 16px to the rem.

## Consequences

- At the browser's usual 16px nothing looks different.
- A brand that writes room, control sizes, lines, corners or shadows in px keeps them in px.
- A brand or site with a size of words in px is now refused, until it writes rem. The fix in the message is the whole change.
  `migrate upgrade` does not rewrite it.
