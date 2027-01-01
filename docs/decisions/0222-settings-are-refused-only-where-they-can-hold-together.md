# 0222. Settings are refused only where they can hold together

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** The door

Makes the rule of [0212](0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md) more exact. Its other points stay.

## Context

The check refused pairs of settings that fight wherever both were given, also when two binds could never both hold a value, when no `when` ever draws the part, and when one of the two only did nothing. Cards that had passed and drew well stopped passing on an upgrade.

## Decision

A pair is refused only where it can really hold together.

- Binds that read the same values are tried with every value those can take. `match`, `equals` and `not` are read. A value that cannot be worked out counts as holding.
- A part whose `when`, or an ancestor's, never holds beside them is not drawn, so it has no pair.
- A rule marked `idle` is one where a setting does nothing and harms nothing. It is held only where one use writes both.

## Consequences

Fewer cards are refused. A card that fights through a variant, a handed setting or two binds that can both hold is refused as before. A list of values too long to try is taken as one that can hold.
