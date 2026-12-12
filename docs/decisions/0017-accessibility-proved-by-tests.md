# 0017. Accessibility proved by tests

**Status:** Accepted, 2026-12-08. The target size floor it proves is named in [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md)
**Box:** Components: atoms, block registry, page registry

## Context

Generated screens often shut people out. A product that claims accessibility has to prove it.

## Decision

- Every block meets WCAG 2.2 Level AA, in every sample brand, language and width.
- It is proved by automated tests (`bun run a11y`) and by readability floors on brand settings, not promised as a guarantee.
- A page follows an exact structure, so the rules a block holds cannot be broken by composing it.

## Consequences

- A block that fails the gate does not merge.
- The product says what accessibility is built in, and only what the check or the blocks hold.
