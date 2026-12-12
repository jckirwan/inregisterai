# 0011. One doorway to the backend

**Status:** Accepted, 2026-12-07
**Box:** State: API

## Context

When every screen writes its own backend calls, a backend change lands in twenty places and the calls drift from the API.

## Decision

- Backend engineers own the API. Frontend engineers own the contract with it, kept in the definition.
- Every frontend reaches the backend through the contract layer, which knows each call by name. No page or block makes up a call.
- The contract supports any API technology in use. REST is built first.

## Consequences

- A backend change is one change to the contract.
- The scanner reports hand-written calls in other codebases.
