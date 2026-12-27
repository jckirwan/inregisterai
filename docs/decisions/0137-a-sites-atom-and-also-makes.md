# 0137. A site's atom and the elements it lists in alsoMakes

**Status:** Proposed, #399. Would add to [0128](0128-an-atoms-code-is-read-and-only-atoms-are-coded.md). Keeps [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) and [0002](0002-not-a-component-library.md)
**Waits for:** the maintainer to choose what a site's own atom may list in `alsoMakes`.
**Box:** Components: atoms, the door (the check at the registry)

## Context

A coded block relabelled as an atom is now caught when it makes a control, places an atom, is built on one, or hides either behind another name or a helper file (IR706, IR707, IR721, IR722).

One way is left that the records allow. A site's atom may list any element that is not a control in `alsoMakes`, with a reason. So an atom can list `h3`, `p`, `img` and `ul`, give each a sentence, and be a whole card written in code. `heading`, `text`, `image` and `list` already are those, with their own brand settings.

## The choice

1. **Refuse it for a site's atom.** A site's atom may not list an element that one of the product's atoms is named for by its `control`, such as `h3`, `p` or `img`. Elements no atom is named for stay. It would refuse some definitions that pass today, and `migrate upgrade` could not change them.
2. **Keep it.** A reason in the card is enough, and review holds the rest.

Nothing is built. A chart that draws its own list of figures for a screen reader is an honest atom that the first choice would refuse.
