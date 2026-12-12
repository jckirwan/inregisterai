# 0006. First paint from a built snapshot, live after

**Status:** Accepted, 2026-12-08
**Box:** State: WebSocket; components: subscription

## Context

A page that waited for a socket before drawing would be slow and would break offline.

## Decision

- A page first draws from a snapshot made at build time. The subscription brings changes after that.
- The registry is one program that runs three ways: on a developer's machine, hosted, and as a snapshot written at build time for mobile apps and first loads.
- The registry keeps versions. A version can be pinned and a change rolled back.

## Consequences

- A site with no registry address still works, drawn from its build alone.
- A site rebuilds when its registry accepts a change, so the snapshot stays close to live.
