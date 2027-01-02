# 0247. A setting may read JSON text, and a sheet may fill the width and fit its height

**Status:** Proposed, 2027-01-02. Adds to [0133](0133-groups-any-of-and-a-search-over-several-fields.md) and [0181](0181-a-ring-look-and-slices-of-a-whole.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the overlay, meter and data-tree cards; the door (binding).

## Context

The check refused uses that are fair: some the product already drew, some its own cards promised.

## Decision

- **A new format, `json`,** on an object setting: it may also be bound to text. `data-tree`'s `data` has it.
- **`by-day` and `grouped-levels` give described items,** the item they were handed with their own fields added.
- **A new item written as fields may hold binds,** each held to its field, as args are elsewhere ([0074](0074-filter-sort-and-search-a-list-by-named-tests.md)).
- **A `meter` needs a `value` or `sections`,** not always a value. With parts alone it draws no mark.
- **An overlay on a side at the full width may take `height: fit`.** It then fills the width and is as tall as what is in it. With no side, or another height, the two still fight.

## Consequences

- A meter with neither is refused as IR136, where it was IR106.
