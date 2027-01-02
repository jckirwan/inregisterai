# 0102. Where things sit may change with the screen, and room may differ above and below

**Status:** Accepted, 2026-12-26, with the merge of #394. Adds to [0040](0040-layout-steps-per-screen-and-motion-on-view.md). Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375). Changed in part by [0295](0295-room-may-differ-at-the-two-sides-of-a-line.md).
**Box:** Components: atoms (row, stack, text, heading, card, region); the check.

## Context

Many real pages centre on a phone what sits at the start on a desktop. Counts and gaps could change with the screen (0040), places could not. A card's head often has more room above than below, and `paddingblock` gives both sides one step.

## Decision

- **A place may be given per screen.** `spread` and `align` on `row`, and `align` on `stack`, `text` and `heading`, take one value of their list, or a value for the smallest screen and then `size:value` at each Tailwind breakpoint where it changes, smallest first: `"center lg:start"`. A card writes `"start | center per screen"`. The list is the same fixed list, and the check refuses anything else (IR105). Behaviour, not looks, so no scale.
- **One rule for each property and screen size.** The first value is drawn by the block's own class. Each later size is one class that reads one variable the block sets from its fixed list. Fifteen rules cover every value.
- **`paddingstart` and `paddingend`** on `card`, `stack`, `row` and `region` take a step of the space scale for the room above only or below only. They win over `padding` and `paddingblock` on their side. The scale already had both names and their rules.
- **A box that is given its width keeps its rows as size containers.** A row is no size container inside a box as wide as what it holds. That rule no longer reaches the item that takes the room left in a row (`grow`), or a `container`.

No setting for a child that spans more than one column: `proportions` with `split` already draws a wide part beside a narrow one from a named screen size.

## Options weighed

- **A second setting per screen size** (`align-lg`). Rejected for the reason in 0040.
- **Two steps in `paddingblock`**, such as `"6 2"`. Rejected: it reads like a step per screen, and needs a new class or an inline length.
- **A column span on a child.** Rejected for now: it would be a setting on every block, and the case asked for is `proportions: "2:1"`.

## Consequences

- Every default draws what it drew before.
- The atoms stylesheet grows by fifteen short rules.
- A `stack` whose `align` names `center` at any size treats what is in it as it treats a centred stack at every size, for the rows-as-containers rule.
- `paddingstart` and `paddingend` are of the block direction, above and below, not the sides of a line. Room that differs at the two sides of a line is not asked for yet.
