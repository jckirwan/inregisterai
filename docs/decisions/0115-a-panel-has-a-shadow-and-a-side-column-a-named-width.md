# 0115. A panel has a shadow, and a side column a named width

**Status:** Proposed, 2026-12-26 (#375). Adds to [0040](0040-layout-steps-per-screen-and-motion-on-view.md) and [0102](0102-places-and-room-that-differ-by-width-and-side.md).

**Box:** Components: atoms (stack, card, columns, row, region); UI config and brand: base UI config (the maxwidth scale).

## Context

A main part inset beside a side bar is a `stack` with a surface and a corner. Many apps lift it with a small shadow, and only on a wide screen: on a phone it is the whole page, flat and square. A `stack` had no shadow, and a corner was one step at every width.

A side column had one width for the whole brand, `--sidebar-width`, or a share of the room. A page with a side bar and a narrower column beside its content could not say both.

Every card had one corner. Room above and below was one step at every width.

## Decision

- `stack` takes `shadow`, a step of the shadow scale. It does not pass down to what the stack holds.
- `card` takes `round`, a step of the radius scale, in place of the corner its emphasis gives it.
- On `stack` and `card`, `shadow` and `round` may be given per screen, such as `"none lg:low"`. So may `paddingstart` and `paddingend` on `stack`, `row`, `card` and `region`.
- `columns` takes `sidewidth`, a step of the `maxwidth` scale, with `proportions` as `side:rest` or the new `rest:side`. Left out, it is the brand's `--side-column-width`, which is `--sidebar-width` unless the brand says another. The check refuses it with any other proportion, and refuses `full` (IR136).
- `1:4` and `4:1` join the proportions.

## Options weighed

- **A scale of side widths.** Rejected: `maxwidth` already names widths of this size, and a site may add a step to it.
- **A width on any block.** Rejected: the width of a column belongs to what lays the columns out.
- **A look for the inset panel.** Rejected: it is made of settings that are each useful alone.

## Consequences

- Every default draws what it drew before.
- The brand stylesheet has a class for each new step at each screen size. The atoms' stylesheet has one new rule for the shadow.
- `sidewidth` is one step at every width. Below `split` there is one column, so it is not used there.
