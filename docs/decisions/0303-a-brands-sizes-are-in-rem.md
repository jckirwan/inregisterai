# 0303. A brand's sizes are in rem

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config.

## Context

The product's own defaults wrote words, the room between things and the sizes of controls in px. A browser lets a person set
larger words, and a size in px does not follow it. Nothing said so to a person writing a brand.

## Decision

- The product's defaults, the neutral brand and the sample brands write words, room, and the sizes of controls, icons and marks
  in rem, at the size they had: 16px is 1rem.
- Lines, edges, focus rings, corners, shadows, blur, small motion and textures stay in px. So do the floors the check counts:
  24px for a target and 12px for words, read at 16px to the rem.

## Consequences

- At the browser's usual 16px nothing looks different.
- A brand that writes its own sizes in px keeps them in px.
