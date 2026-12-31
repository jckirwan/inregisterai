# 0063. A variant is a named look for one block, made only of brand settings and steps

**Status:** Accepted, 2026-12-16, with the merge of #242. Decided by the maintainer in #241. Builds on [0024](0024-per-use-looks-are-named-steps.md) (looks are steps) and [0062](0062-the-product-ships-atoms-and-recipes.md) (recipes). [0059](0059-a-brand-is-a-whole-look-never-one-per-part.md) holds. Narrowed by [0070](0070-a-variant-is-asked-for-within-its-sets-name.md): how a use names a variant, and when two sets clash. Changed by [0212](0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md).
**Box:** Components: atoms, the block registry; UI config and brand: the scales

## Context

The parity harness showed looks a brand cannot express today: a secondary or destructive badge, the off track of a switch, the weight and line height of a label, a narrow card whose sections hold their own room. A page can set steps use by use, but then every use repeats the same bundle, and nothing names it.

## Decision

- A **variant** is a named look for one block: a bundle of that block's own settings. A **variant set** is a card of kind `variants` that names the block and its variants. It is registered like a block or a behaviour and shipped as a recipe under `recipes/`, so `find` and `get` give it.
- A use picks one: `"variant": "secondary"`. The loader gives the block a `variant` setting whose steps are the variant names, so an unknown name is IR105. What the use sets itself wins over the variant's.
- **The guard.** A variant may only point at a step of a brand scale, a fixed choice or a boolean the block already takes. Never a colour, a size, a shadow or a length. IR175 refuses a raw value or a step the scale lacks. IR174 refuses a set for a block that is not registered, a setting the block lacks, a bad name, or a name two sets both give. Brand still owns every value, so switching brand restyles every variant.
- **Atoms change minimally.** The renderer merges the variant's settings into the use. An atom changes only when a look needs a setting it did not take: the `wash` and `edge` scales (a soft fill, an edge colour), `outline` and `wash` on badge and tag, label size, weight and leading on checkbox, radio and switch, `drawn` for a checkbox and radio, `track` for a switch, `wash` on stack, `paddingblock` and label looks on text-field.
- **Tap floor.** A compact row below the tap scale is allowed only for what is not pressed. A pressable target keeps the 24px floor.
- The new brand settings are optional with defaults that pass their floors, so no existing brand has to change.

## Consequences

- A recipe can carry a library's looks (shadcn badge variants, MUI chip variants) without typing a value anywhere.
- Readability floors stay: a pale shadcn border or off track is drawn darker where the floor needs it. The harness figures show that as a difference we keep.
- A variant that wants a setting the block lacks needs a small atom change, by a record or an issue naming the box.
