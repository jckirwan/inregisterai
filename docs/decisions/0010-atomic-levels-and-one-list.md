# 0010. Atomic levels and one list of building blocks

**Status:** Accepted, 2026-12-05 Its levels are replaced by [0066](0066-atoms-blocks-and-pages.md): three levels, atom, block and page.
**Box:** Components: atoms, block registry

## Context

An AI tool finds it easier to write a new button than to find the existing one, unless it knows what exists and what size of piece it is building.

## Decision

- Building blocks follow atomic levels: atoms, then molecules and organisms composed from them, then pages.
- There is one list of every block. An AI tool looks there first, through MCP `find`, and uses what exists.
- The base covers every component a team would otherwise hand-roll or take from another kit, to the product's standard. What is left out on purpose is listed with what to use instead.

## Consequences

- A missing block is a gap to fill in the base or register, never a reason to hand-roll.
- Coverage is measured against the components teams actually reach for.
