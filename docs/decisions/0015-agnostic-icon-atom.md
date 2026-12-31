# 0015. An agnostic Icon atom over registered icon sets

**Status:** Accepted, 2026-12-12. Changed by [0212](0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md): a name may come from data with a fixed list of values
**Box:** Components: atoms; UI config and brand: assets registry

## Context

An icon set is part of a brand, but the atom that draws icons must not be tied to any one set or library.

## Decision

- The Icon atom draws any icon from any registered icon set, at brand sizes, in the colour of the text around it, with a spoken label or marked decorative. It holds no icons of its own.
- An icon set is an asset. It registers its icons by name, may map its own names onto shared names (`close`, `search`, `menu`), and declares its style (line or fill). Each brand picks a default set.
- A page writes `icon: cart` (the brand's set) or `icon: <set>:cart` (a pinned set). Size and colour are brand settings, never props on one icon.
- A page that asks for an icon a brand's set does not have is **refused at the door**, not drawn with a fallback.
- Registered SVG is cleaned or refused at the door: no script, no event attributes, no outside references.
- Today's built-in icons become the base set, registered like any other.

## Consequences

- A brand swap changes how icons look without any page changing what it says.
- A missing icon is found when the change is made, not by a user.
