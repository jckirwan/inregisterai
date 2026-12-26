# 0131. A native app runs the registry's plan itself, starting with a small .NET core and no live link

**Status:** Proposed, 2026-12-26, #91. A scoping record: nothing is built
**Waits for:** the maintainer, who put native app work aside on 2026-12-26. Nothing here is agreed, and nothing is to be built until it is taken up again.
**Box:** State: state registry (just in time) and UI only. Later slices reach API state and the WebSocket

Adds to [0013](0013-just-in-time-activation.md) and [0023](0023-state-pieces-tiers-file-and-one-api-cache.md), and says where their rules live on a target that is not the web. It replaces no part of a record. A later slice for signed-in apps would add to [0060](0060-the-signed-in-visitor-and-the-gateway.md).

## Context

Owners and activation work on the web only. #91 asks for the same on native targets. Its comment adds that behaviours, live compositions and the signed-in visitor are web only too.

### What a native target has today

Read from the code on 2026-12-26.

- **Targets.** `generate` knows `web`, `swift`, `maui` and `laravel`. Laravel is a server, not a native app, and is not part of this record. Nothing is written for Kotlin. Android is reached through MAUI only.
- **Brand settings, scales and words.** `packages/generate/src/phones.ts` writes them for Swift and MAUI. Words with number forms are left out.
- **Shared files.** `tokens/tokens.json`, `contract/names.ts` and `contract/client.ts` are written whatever the targets are. The two contract files are TypeScript, so a native app cannot use them.
- **A guide.** [.NET and SignalR](../dotnet-and-signalr.md) shows a sketch of following a registry from MAUI. It says the sketch is not shipped and not tested.
- **No code.** The repository has no Swift, C# or Kotlin runtime, no native demo and no native test. CI runs on Linux only.

### What it lacks

- **The plan and the declared state.** `planOf`, the slices, the actions and the calls are bundled into `web/definition.json` and `web/plan.json`. A definition whose targets leave out `web` gets neither.
- **A runtime.** The store, activation, the four answers, actions, the API cache, keeping and the visitor guard are TypeScript in `packages/web/src/contract/`.
- **A place for owner code.** An owner's `code` must be a `.js`, `.ts`, `.tsx` or `.mjs` file (IR630). `hasCode` in the plan is one yes or no, not one for each target.
- **A live feed made for it.** The `brands` key is CSS. The `definition` key is the web bundle.
- **Behaviours, compositions, pages and blocks.** None has a native form. A definition that names a native target gets IR712 warnings for what that target cannot draw.

### What older records already say

A native app takes new settings and words live, not new compiled blocks ([0004](0004-one-state-registry-register-and-listen.md)). It draws first from a snapshot made at build ([0006](0006-first-paint-from-a-snapshot.md)). A site never runs code it did not build ([0023](0023-state-pieces-tiers-file-and-one-api-cache.md)). An owner's `code` changes only with the maintainer ([0034](0034-owner-code-changes-need-the-maintainer.md)). Only the web runs helpers ([0084](0084-a-sites-own-helper-is-steps-not-code.md)). A list of named operations is proved by worked cases ([0069](0069-a-small-set-of-named-operations-composed-through-args.md)).

## Decision

### 1. Share the data, write the runtime once for each platform

**Shared as plain data**, written by `generate` to one new file under `contract/`, so it is there for any targets:

- the plan, from the same `planOf`: owners, names, tiers, waits, and what each page activates and warms;
- each slice: shape, start value, `keep`, `visitor`;
- each action: what it sets, its call, `invalidates`, `runs`;
- each call: method, path, `takes`, `returns`, `wait`, `fresh`, `changes`.

No token, no secret and no setting's value goes in it.

**The four answers are shared as a shape and a rule.** `ready` carries the value. `pending` carries the owner. `absent` carries the closest names. `error` carries the owner, the reason and the time.

**Shared as worked cases.** Some rules are only in web code: the 2 second gap before a retry, one slot for each action, a newer run replaces an older one, the 5 second default wait, asking only reads. They are written once as a file of cases, each a list of steps and the answers expected. The web tests and every native test suite runs the same file.

**Each platform runs itself:** the store, activation, timers, actions, calls, the cache, the check of a value against its shape, storage, the entry hash for change signals, the visitor guard, and all owner code.

*Turned down:* one runtime for every platform, such as the web core run inside a JavaScript engine in the app. It saves a second copy of the rules. It adds an engine to every app, and every value crosses a bridge.

*Turned down:* the app reads `web/definition.json`. It is shaped for the web, carries cards and icons, and is not written when `web` is not a target.

### 2. .NET first, as a plain class library

It uses no MAUI type, so MAUI, WPF and a .NET server can all use it. One core reaches iPhone, Android and Windows. MAUI output and a guide are already there. .NET reads free-form JSON without help, and its tests run on the Linux that CI has. CI would need the .NET kit added.

*Turned down:* Swift first. It reaches Apple devices only, and needs its own type for free-form values. It should go first instead if the first real app is for iPhone alone. *Not confirmed:* how much of the needed Apple library works on Linux.

*Turned down:* Kotlin first. The product writes nothing for it today.

### 3. The page tier comes from the app's navigation, by page name

The app says `enter("pricing")` when a screen opens, with the name of a page in the registry. A screen with no page asks by name (`need`). The library never activates from a getter or while a screen is being drawn. Warming does nothing, because the code is already in the app.

*Turned down:* a list in the app of what each screen activates. It would set tiers outside the registry, against 0013.

*Not confirmed:* that a real app's screens line up with the site's pages. No native app exists to try it on.

### 4. Owner code is in the app's own build, registered by owner name

The app hands the library a module for an owner. The registry never sends one. An owner with web code and no module in the app activates its data only, and says so, as the web does today.

*Turned down:* `code.dotnet` on the owner's card. It needs IR630 to change, `hasCode` for each target, and a door that holds code it never serves. It becomes worth it when the check has to say which owners an app is missing.

### 5. The first slice draws from the build and follows nothing

This is a stage, not an exception. What a design system registers is followed live ([0004](0004-one-state-registry-register-and-listen.md)), and a native app is not done until it follows too.

The app ships the data file and runs from it (0006). This is the smallest thing that is still true to the plan.

When following is built, later:

- It takes data only, never code. A name the app has no code for gives its data.
- It needs the plan, the state data and the words as keys made for a program to read. The CSS in `brands` is not one. What those keys are, and whether app state has one, is being decided in record 0124. This record does not assume its answer, and following waits for it.
- **A project on a hosted registry needs the site's own server.** Its `/live` opens with a one-time code, asked for with the project's key. The key may not be in an app. A site's gateway already hands out such a code ([0123](0123-a-site-gets-its-live-code-from-its-own-gateway.md)), but no app has used it. A single hosted registry answers its `/live` to anyone who asks by its host name.

*Turned down:* following in the first slice. It needs 0124, new keys and an answer for projects, and owners and activation work without it.

### 6. An app holds no site secret, and at most the visitor's session

For later slices. The first makes no calls.

- A call to an API with no session source goes straight to the API. A `$secret` header ([0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md)) must not be built into an app, where anyone can read it out.
- A `site-token` call goes to a gateway, which holds the token.
- A visitor's call goes to the site's own gateway with `bearer: true`, which exists today. The app keeps the session in the device's secure store. The gateway never renews a bearer session, so the app does.
- With a `visitor-session` API and no adapter, that session is the backend's own token, and the app would hold it.

*Turned down:* the app keeping tokens and calling a visitor's API itself. It goes round the one doorway ([0011](0011-one-doorway-to-the-backend.md), 0060).

*Not confirmed:* how an app first gets its session. That is the site's own sign-in, and no native path for it was found.

## The first slice

1. `generate` writes the data file.
2. A file of activation cases, run by the web tests.
3. A .NET library: the plan, the slices, the four answers, `ask`, `need`, `enter`, app modules, and actions that set state and run other actions, with the slot and the wait.
4. .NET tests that run the same cases and load the sample's data file, and a CI job for them.

An action with a call answers `error` and says calls are not built. A write to a visitor's slice is refused.

### What is left out, in the order it might come

1. Calls, the one cache, the shape check and `keep`.
2. The signed-in visitor, with sign-out clearing what was theirs.
3. Following live, after 0124.
4. Behaviours, compositions, pages and blocks. These are the components layer and need a record of their own.

Also left out: Swift and Kotlin, the address ([0073](0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md)), sharing across windows, helpers, and publishing a package.

## What would prove it works

- Every case passes on the web and in .NET, from one file. A rule changed on one side only fails a test.
- For every sample page, `enter` in .NET activates the same owners as the web's pinned list (`activation-budget.pin.json`).
- A definition whose only target is `maui` still gets the data file.
- A name nobody declared answers `absent`. A module that fails answers `error`, then `ready` when asked again after the gap.
- A cold action run twice does the second only. One whose owner is too slow answers `timeout`.
- The web runtime's own code is not changed, and `bun run check` still says 0 errors, 0 warnings.

## Open, for the maintainer

1. **Platform.** .NET first, unless the first real app is for iPhone alone.
2. **Who owns the library.** Keep it in this repository under `native/dotnet/`, with no published package until a real app uses it.
3. **Owner code on the card.** Not yet. Apps register modules by name.
4. **Apps and projects.** When following is built, let an app reach a project through the site's own server. Do not put a key in an app. A read-only key would be a record of its own, with a security review.

## Consequences

- The state rules get a second implementation. The cases are what hold the two together, so a new activation rule needs a case.
- The product gains a toolchain it does not have today.
- A native app gets owners and activation, but still draws its own screens.
