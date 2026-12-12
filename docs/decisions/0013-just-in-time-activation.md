# 0013. Just-in-time activation, asked for by name

**Status:** Accepted, 2026-12-08. Partly replaced by [0023](0023-state-pieces-tiers-file-and-one-api-cache.md): the answers a caller can get.
**Box:** State: state registry (JIT mode)

## Context

Loading every feature's state and code up front, so that any screen can call any action, makes every page pay for features it never uses.

## Decision

- **Three tiers feed one activation set** that only grows during a session: *always*, *when a page that lists it is reached*, and *when first asked for by name*.
- **The tier is set in the registry, never by the owner**, so a piece cannot make itself eager.
- **Asked for by name, never by owner.** A caller asks for `cart` or `cart.add`. The registry finds the owner, which is declared before anything loads, and activates it on the first ask.
- **Three states for a name (four since [0023](0023-state-pieces-tiers-file-and-one-api-cache.md): see the `error` answer):** *ready*; *pending* (declared, not active yet); *absent* (never declared). Callers draw pending as a state, never crash on it.
- **Pages carry the plan.** A page in the page registry lists what it *activates* and what it *warms*. Warming downloads code at idle (`modulepreload` or speculation rules) and never runs it.
- **Nothing waits forever.** With no owner data, everything activates and a warning is given. A call to a cold owner is queued in one slot (latest wins, a superseded call rejects at once), times out, can be withdrawn, and is reported.
- **Activation happens from events and effects, never while drawing**, so a prefetched or hidden page cannot activate anything.

## Consequences

- The check enforces one owner per name and that a published name was declared.
- A test pins what each page activates, and each activation leaves a performance mark and a log entry (which piece, which tier, failed or not).
- A failed activation needs a reload. That cost is accepted for now.
