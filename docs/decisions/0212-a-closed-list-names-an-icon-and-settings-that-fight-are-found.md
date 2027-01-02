# 0212. A closed list names an icon from data, and settings that fight are found wherever they come from

**Status:** Proposed, 2027-01-01. Widens [0015](0015-agnostic-icon-atom.md), [0039](0039-settings-that-go-together-and-a-button-size-of-words.md) and [0063](0063-a-variant-is-a-named-look-for-one-block.md). Box: the check, the guard at the registry door. Changed in part by [0222](0222-settings-are-refused-only-where-they-can-hold-together.md) and by [0231](0231-a-list-a-card-takes-may-name-its-icons.md).
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

An icon's name from data was refused, even where the shape it was read from listed every name it could be. So a list of destinations or tabs given as data needed a fixed number of places, or a `match` for each symbol.

The check saw two settings that fight only when both were written on the block. One set by a variant, or handed to a part through a composition, got through, and one of the two was silently not drawn. Two bound settings were refused even where only one could ever hold a value.

## Decision

1. An icon setting may be bound to a value whose shape has a fixed list of names: a setting of the card, a field of a loop's item, the page's content or a call's answer. Every brand's set must have each name, and a release carries them all. A free name stays refused (IR806).
2. A card's `refuses` rules are held to the settings a use ends up with: what it writes, then what its variant sets. A variant whose own settings fight is refused. A setting handed to a part of a composition is held to that part's rules, one level down.
3. A bind through `match`, `equals` or `not` says when it holds a value. Two that can never both hold one pass. An empty value holds nothing.
4. A `needs` rule is met by a variant's setting. A variant's setting alone does not ask for one.
5. A variant may set a button's `iconframe` and a toggle button's `mark: none`. Each changes only how the block is drawn, and the block's own rules still hold the toggle to more than colour.
6. `select` and `link` take `iconsize` and `icontone`, for the arrow and the icon. A button with `expands` and no icon takes `icontone` for its arrow. A button of words alone with `arrowplace: end` takes its width step.

## Consequences

- A use that names a variant and writes a setting the variant fights is now refused. So is a use that hands a composition such a setting.
- A variant cannot be asked for and then have one of its settings taken off by the use. Pick another variant.
- A fight two compositions deep is not found.
