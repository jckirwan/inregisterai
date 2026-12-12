# 0022. State pieces register by owner, tiers live in one registry file, and one API cache sits in the core

**Status:** Proposed, 2026-12-12
**Box:** State: state registry (JIT), UI only, API. Components: page registry.

Adds to [0012](0012-state-slices-keys-and-owners.md) and [0013](0013-just-in-time-activation.md), saying where each of their rules lives. Neither is replaced. Issue [#23](https://github.com/jckirwan/inregisterai/issues/23).

## Context

0012 and 0013 say every name has one owner, tiers are set by the registry, and a cold call waits in one slot. They do not say where an owner declares itself, where a tier is written, who owns a backend call, or what a failed activation answers. Today all state is one central file, live from the first paint, and backend data has two homes: the plain contract layer has no cache, and the React demo keeps its own in a generated Redux Toolkit api.

## Decision

- **One file per owner.** An owner declares its slices and actions in `state/<owner>.json`, in the definition or in any `registerFrom` folder. Slices and actions keep the shapes they have today. The old `contract/state.json` and `contract/actions.json` are read as one owner, `app`, with tier `always`, and the check warns until they are moved.
- **Tiers in one registry file.** `state/tiers.json` lists the `always` owners. Pages add the page tier with `activates`. Everything else is `ask`. An owner's file that names a tier is refused.
- **Calls are owned by the contract, not by a feature.** They are declared once in `contract/calls.json` (0011). The API slice's keys are call names plus their input. Calls do not activate; they are fetched when first asked for.
- **One API cache, in the core.** It lives beside the store in the contract layer, knows no framework, and is the single source of truth for backend data. Answers are checked against the call's `returns` before they are kept. Actions name the reading calls they make out of date with `invalidates`. An action whose call only reads may not set UI state from its result. The generated Redux Toolkit api is retired; adapters read the core cache.
- **One plan for everyone.** `planOf(definition)` works out owners, names, tiers and each page's activates and warms. The check, the generator, the service and the web runtime all use it. `/live` carries it as the `plan` key, and the snapshot carries it for first paint. The registry serves declarations only, never owner code; owner code comes from the site's own build.
- **One slot per action name** for a cold call: a newer call of the same action supersedes the older at once. Each owner has a `wait` (default 5 seconds, 100 milliseconds to 15 seconds); a call that waits longer is answered `timeout`. A call can be withdrawn with an `AbortSignal`.
- **A failed activation answers `pending` with `failed` set**, so callers keep the three answers 0013 names and can still say "reload".
- **An action sets only its own owner's state.**

## Consequences

- A feature is one file to add or take away, and the check sees every owner at once.
- A reviewer sees every eager piece in one short file.
- Every target reads backend data from one place, so two pages share one fetch and an invitation refreshes the team list for both.
- A site never runs code it did not build, whatever comes through the door.
- A React app that used the generated Redux Toolkit api moves to the adapter.
- New check codes in area 6: IR613 to IR622 and IR624.
