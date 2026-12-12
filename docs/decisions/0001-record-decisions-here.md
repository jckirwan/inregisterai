# 0001. Decisions are recorded here

**Status:** Accepted, 2026-12-12
**Box:** None (how the project works)

## Context

Decisions that shape InRegisterAi were made in conversation and kept outside the repository. People and AI tools working in the repository could not see them, so a change could undo a decision nobody in the room knew about.

## Decision

- Every decision that shapes the product gets a short record in `docs/decisions/`: context, decision, consequences, and the box of the architecture it serves (see [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md)).
- A record is never rewritten to say something else. A new record replaces it, and the old one's status says so.
- `AGENTS.md` and every specialist agent point here instead of repeating the rules, so there is one place to change a rule.

## Consequences

- An AI tool can check a change against the records before it writes it.
- A pull request that goes against a record either changes nothing or adds a record that replaces it.
