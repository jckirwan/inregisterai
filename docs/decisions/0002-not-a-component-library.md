# 0002. InRegisterAi is not a component library

**Status:** Accepted, 2026-12-12
**Box:** All three layers

## Context

AI tools now write much of a product's frontend. Given a free hand, they drift from the brand, build the same thing again instead of finding the one that exists, leave out accessibility, and produce code nobody can maintain. A component library alone does not stop this: an AI tool reaches past it and hand-rolls a button, or recomposes a page from scratch. That is what happens with copy-in libraries today.

## Decision

InRegisterAi is a design system delivered as a live service. It is three layers (state, UI config and brand, components), each a product base plus a registry the customer fills, all registering into one state registry, checked at one door, and followed live by every site and app. The components are one part of it, not the product.

**The rule that keeps this true:** every issue and pull request names the box of the architecture it serves ([0003](0003-three-layers-each-a-base-plus-an-empty-registry.md)). Work that serves no box needs the maintainer's agreement before it starts.

## Consequences

- Work on blocks is weighed against the other layers. A gap in the state or brand layer is as important as a missing block.
- The success test is not "the library has a block for that". It is "an AI tool could only build things that fit".
