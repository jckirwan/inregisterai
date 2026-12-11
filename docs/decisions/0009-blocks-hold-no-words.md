# 0009. Blocks hold no words of their own

**Status:** Accepted, 2026-12-06
**Box:** Components: atoms, block registry

## Context

Text typed into a block cannot be translated, and every copy of it drifts.

## Decision

- No block contains a string that the content system did not give it.
- Internationalisation is a pass-through: the content side translates, and a block only receives a string or a key that resolves to one.

## Consequences

- The check refuses a block or page with typed-in words.
- Languages are added in content, never in blocks.
