# 0023. State pieces register by owner, tiers live in one registry file, one API cache sits in the core, and the backend can say its data changed

**Status:** Accepted, 2026-12-13.
**Box:** State: state registry (JIT), UI only, API, WebSocket. Components: page registry.

Adds to [0012](0012-state-slices-keys-and-owners.md) and [0013](0013-just-in-time-activation.md), saying where each of their rules lives. **It replaces one part of 0013: the answers a caller can get.** 0013 names three (ready, pending, absent); this record adds a fourth, `error`. The rest of 0013 stands. Issue [#23](https://github.com/jckirwan/inregisterai/issues/23).

## Context

0012 and 0013 say every name has one owner, tiers are set by the registry, and a cold call waits in one slot. They do not say where an owner declares itself, where a tier is written, who owns a backend call, or what a failed activation answers. Today all state is one central file, live from the first paint. Backend data has two homes: the plain contract layer has no cache, and the React demo keeps its own in a generated Redux Toolkit client. Nothing tells a site when the backend's data changed, so a cached answer is only renewed by age or by the site's own actions.

## Decision

- **One file per owner.** An owner declares its slices and actions in `state/<owner>.json`, in the definition or in any `registerFrom` folder. Slices and actions keep the shapes they have today. The old `contract/state.json` and `contract/actions.json` are read as one owner, `app`, with tier `always`, and the check warns until they are moved.
- **Every name starts with its owner's name.** A slice is the owner's name or `<owner>.<name>`; an action is `<owner>.<name>` (`cart`, `cart.items`, `cart.add`). The check refuses any other name.
- **Tiers in one registry file.** `state/tiers.json` lists the `always` owners. Pages add the page tier with `activates`. Everything else is `ask`. An owner's file that names a tier is refused.
- **Only the maintainer may change `state/tiers.json` through the door.** The registry keeps a list of maintainer logins (`INREGISTER_MAINTAINERS`, each also a writer). A change that writes, edits or removes `state/tiers.json` is refused unless it comes from a GitHub sign-in on that list. The write key and other writers' sign-ins are refused, and the whole change with them, with `IR901`: "Only the maintainer may change state/tiers.json, which decides what loads on every page." Over HTTP the answer is 403. A registry on one machine, with no sign-in, counts its one user as the maintainer. This is the door's first rule that depends on the file and not only on whether someone may write.
- **Calls are owned by the contract, not by a feature.** They are declared once in `contract/calls.json` (0011). The API slice's keys are call names plus their input. Calls do not activate; they are fetched when first asked for.
- **One API cache, in the core.** It lives beside the store in the contract layer, knows no framework, and is the single source of truth for backend data. Answers are checked against the call's `returns` before they are kept. Actions name the reading calls they make out of date with `invalidates`. An action whose call only reads may not set UI state from its result.
- **The generated Redux Toolkit client is retired.** `generated/contract/rtk.ts` is no longer written. React reads the core cache through an adapter (`useName`, `useQuery`). A site that set `"rtk": true` in `inregister.json` takes it out, and swaps each generated hook for `useQuery(call, input)` and each mutation for `run(action)`. Until it does, the check warns and the generator writes nothing for it.
- **The backend can say "this data changed".** It posts to the registry's `POST /changed` with its own backend key, never a write key, and never from a page. The message names a call and the input fields that pick out the entries, never the data. Those fields never leave the registry: it turns them into an entry hash, and `/live` sends the signal only to sites subscribed to that hash, which are the sites already holding that entry. Nothing readable is broadcast. `/live` passes it to the sites that follow that call. Each site's cache marks the matching entries out of date and fetches again only those in use. A call must declare `changes` in `contract/calls.json` to be told it changed.
- **One plan for everyone.** `planOf(definition)` works out owners, names, tiers and each page's activates and warms. The check, the generator, the service and the web runtime all use it. `/live` carries it as the `plan` key, and the snapshot carries it for first paint. The registry serves declarations only, never owner code; owner code comes from the site's own build.
- **One slot per action name** for a cold call: a newer call of the same action supersedes the older at once. Each owner has a `wait` (default 5 seconds, 100 milliseconds to 15 seconds); a call that waits longer is answered `timeout`. A call can be withdrawn with an `AbortSignal`.
- **Four answers for a name:** `ready`, `pending`, `absent`, and `error`, which carries the reason an activation failed. `error` is not for good. The next ask from an event or an effect tries the activation again, so the answer moves from `error` to `pending` to `ready`. Asking while drawing only reads, and never retries.
- **An action changes only its own owner's state.** To affect another owner, it runs that owner's action by name, with `runs`. A run action may not itself run others, so actions never call each other in a circle.
- **Each page has an activation budget.** The check refuses a page whose owners active right after entering it are more than its budget, and a test pins what each sample page activates.

## Decided 2026-12-13

1. The cold-call queue keeps one slot per action name.
2. A failed activation is a fourth answer, `error`, with the reason. The next ask retries it.
3. The generated Redux Toolkit client is retired; React reads the core cache through an adapter.
4. The page budget is a check rule at the door (IR624) and a test.
5. Changing `state/tiers.json` needs the maintainer's sign-in. A plain write key is refused (IR901).
6. An action changes only its own owner's state; to affect another owner it runs that owner's action by name (IR620, IR627).
7. Every name an owner publishes starts with the owner's name (IR626).
8. The backend can say its data changed, over `/live`, in this record rather than a separate one (IR628). The fields stay in the registry; the signal goes only to sites subscribed to that entry's hash.

## Consequences

- A feature is one file to add or take away, and the check sees every owner at once.
- The owner of a name can be read off the name.
- A reviewer sees every eager piece in one short file, and only the maintainer can change it.
- Every target reads backend data from one place, so two pages share one fetch and an invitation refreshes the team list for both.
- A site sees backend changes it did not make, without polling, and still fetches only what it is showing.
- A site never runs code it did not build, whatever comes through the door. The backend key can only say that data changed; it cannot change the definition.
- A failed activation no longer needs a reload.
- Change signals are best effort. When the registry's pool of followed change keys is full, a site that cannot follow a key falls back to the call's `fresh` time and its next ask, with no error, and the pool can be filled only by many distinct client address groups.
- A React app that used the generated Redux Toolkit client moves to the adapter.
- New check codes in area 6, IR614 to IR629. IR623 is used twice: for a call's `fresh` or `wait` out of range (`packages/check/src/contract.ts`), and for an owner's `wait` or a `budget.activates` out of range (`packages/check/src/owners.ts`). IR624 is only the page budget. A new door code, IR901, beside IR900.
- IR900 and IR901 are refusals the service makes at the door (`packages/service/src/registry.ts`), not rules in `packages/check`. Every write goes through the one door, so every writer meets them.
