# 0008. Pages are described, not hand-written

**Status:** Accepted, 2026-12-05
**Box:** Components: page registry

## Context

A hand-written page is where an AI tool recomposes something that already exists, slightly differently.

## Decision

- A page is a short description of which blocks go where, kept in the page registry. Its structure and its content are separate.
- The composition language is bind, repeat, condition, outlet and named helpers. There are no inline expressions.
- Asked for a page, the page registry returns HTML5.

## Consequences

- A page can be checked for mistakes before it goes live.
- Behaviour that needs code is a block or a named helper, registered once, not code inside a page.
