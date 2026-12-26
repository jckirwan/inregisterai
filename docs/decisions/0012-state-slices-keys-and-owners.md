# 0012. State slices, unique keys, one owner

**Status:** Accepted, 2026-12-08. Partly replaced by [0124](0124-a-site-follows-an-index-and-fetches-what-changed.md): a value goes back to its start when a newer declaration no longer fits it, or keeps it another way
**Box:** State: UI only, API, state registry

## Context

Shared state that anyone can write, under any name, clashes and makes the screen flicker.

## Decision

- The state layer has two slices, each an empty base the customer registers into:
  - **UI only**: what drives the screen, such as a selection, a filter or an open panel.
  - **API**: data from the backend. Its cache is the single source of truth for that data. UI state drives queries; it never copies their results.
- Every registered piece of state has a unique key and **one owner**. A name provided by two owners is refused at the door.
- Each key sets its own policy: how long it is kept (page, tab, browser), whether other tabs see its changes, and whether it follows the registry live.

## Consequences

- Registering a key again never resets it.
- A singleton value is state. A family of queries is a set of actions.
