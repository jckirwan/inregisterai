# 0251. The shorthand writes `slot name` where a setting has the same name

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes, with the merge.
**Box:** Components: block registry

## Context

`segment-field` has a setting `end` and a slot `end`. The `split-view` recipe has a setting `start` and a slot `start`. A placed block in the shorthand is one object, so it could give only one of the two.

## Decision

A key `"slot end"` names the slot `end`. A list written under the plain name is still the slot, as before, so no card changes.

## Consequences

The long form already said both. `shorten` now writes such a block short.
