# 0231. A list a card takes may name its icons

**Status:** Proposed, 2027-01-02. Widens [0212](0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md) point 1. Box: the check, the guard at the registry door.
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

A general card that takes a list of any length could not give each item a symbol. The card does not know the names, and a free name is refused, because no release could be sure to carry the symbol.

The place that uses the card often does know them. It writes the list out, name by name.

## Decision

1. A card's setting that is a list of items may hold an item field in the icon format. The card may hand that list on to a loop that draws each item.
2. Where a use writes the list out, each name in it is checked like any other icon name. Every brand's set must have it, and a release carries it.
3. A name that is not known when the check runs stays refused (IR806). Data from a call still needs a shape with a fixed list of names.

## Consequences

- The names are checked where the card is used, not in the card.
- A list filled from free data cannot name symbols. Give its shape the names it may hold.
