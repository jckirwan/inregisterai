# 0124. A site follows an index and fetches only what changed, and app state is one of the pieces

**Status:** Accepted, 2026-12-26, #386 and #382. Built
**Box:** State: WebSocket and the state registry (just in time); the subscription in each layer

Adds to [0004](0004-one-state-registry-register-and-listen.md), [0006](0006-first-paint-from-a-snapshot.md) and [0023](0023-state-pieces-tiers-file-and-one-api-cache.md). It replaces one part of [0012](0012-state-slices-keys-and-owners.md), that registering a key again never resets it: a value that a newer declaration no longer fits, or keeps another way, goes back to its start. It takes as built: an owner the site does not hold answers `absent` (#381), and a project's socket opens with a one-time code (#380).

## Context

A site that draws its own pages follows `definition`, `brands` and `plan`. The registry sends a followed key's whole value on every subscribe and on every change.

So one word changed sends all of `definition` again. It also means every page load downloads all of it, only to find it matches what the site was built with.

A new owner, slice or action reaches the registry, and a running site cannot use it. The contract layer takes its slices and actions once, when it is made.

### Measured

The sample definition, as `/live` sends it, in bytes.

| Key or field | Raw | Gzip, for comparison |
|---|---|---|
| `definition` | 806,016 | 176,383 |
| of which `entries` | 495,837 | 93,230 |
| of which `content` | 168,788 | 51,582 |
| of which `behaviours` | 56,386 | 14,263 |
| of which `helpers` | 53,152 | 8,088 |
| of which `words` | 6,539 | 2,312 |
| of which `contract` | 5,623 | 1,336 |
| `brands` | 189,717 | 21,191 |
| `plan` | 1,444 | 444 |

**The socket does not compress.** The service turns down `permessage-deflate`. The raw column is what travels. Under Bun 1.3.3, the `ws` package ignores its `perMessageDeflate` option, so this is not one setting to change.

The pieces this record proposes:

| Piece | How many | Raw |
|---|---|---|
| `index` | 1 | 3,624 (93 pieces listed) |
| `def:atoms` (atom cards and behaviours) | 1 | 247,712 |
| `def:block:<name>` | 58 | median 1,700, largest 10,014 |
| `def:page:<name>` | 7 | 1,080 to 108,193 |
| `def:words:<language>` | 3 | 2,016 to 2,275 |
| `def:content:<key>:<language>` | 21 | 21 to 28,770 |
| `def:library` (manifest, helpers, formatters, variants) | 1 | 60,971 |
| `def:assets` (icons, fonts, images) | 1 | 10,406 |
| `def:app` (contract and plan) | 1 | 7,046 |

What that means, counting the value sent and leaving `brands` as it is:

| What happens | Today | With pieces |
|---|---|---|
| A page load, nothing changed since the build | 806,016 | about 3,600, or 14,000 where the registry's font address differs from the build's |
| One shared word changes | 806,016 | about 5,600 |
| Words on the landing page change, in one language | 806,016 | about 23,000 |
| One block changes | 806,016 | about 5,300 (a median block) |
| A slice or action changes | 806,016 | about 10,700 |

## Decision

### 1. The keys

- **`index`** lists every piece of the definition with a hash of its value, and carries the registry's salt: `{ "salt": "...", "pieces": { "block:dialog": "<hash>", ... } }`.
- **`def:<piece>`** holds one piece, with its own hash: `{ "hash": "...", "value": ... }`. The pieces are the ones in the table above.
- One function, `piecesOf`, splits a web definition into pieces and hashes each. Its inverse, `assemble`, puts them back. The registry and `generate` both use it. A hash is SHA-256 of the value written with its names sorted, cut to 16 hex characters. The browser never hashes: it compares hashes it was given.
- `generate` writes the hashes of what it built into `definition.json`, as `index`.
- `definition`, `brands`, `plan`, `stylesheet`, `page:<name>:<language>` and `changed:` keys stay as they are. The protocol stays at version 1.

A block has a piece of its own because blocks are what a writer changes, and many pages share them. Atoms are one piece because they change with a release. Content is cut by page and language because that is where the weight of words is.

### 2. What a site does

The site follows `index` and `brands`. When an `index` arrives:

1. It compares each hash with what it holds. At first it holds the build.
2. For each piece that differs, it subscribes to `def:<piece>`, takes the value, and lets the key go. It asks for at most 60 at a time, under the limit of 64 keys a connection.
3. It takes out every piece the index no longer lists.
4. **It swaps only when every hash matches the newest index.** What it draws is then exactly one version of the registry. `brands` comes on its own key, so "exactly one version" is about the definition and app state.
5. The whole is checked as `definition` is today. It is applied in one turn: app state first, then the definition.

The rules for two keys out of step:

- A piece that does not match the newest index is held, never drawn. The next index or piece settles it.
- A newer index while pieces are on the way starts the comparison again. Pieces already matching are kept.
- If the set is not complete in 15 seconds, the site logs one line, keeps what it draws, and connects again.

`@inregister/web` does all of this in one call, `followDefinition`, built on `followRegistry`. There is no second socket and no second client. A site that draws its own screens and wants only app state asks the same call for `app` alone.

### 3. Just in time: changed pieces, on every page

A site fetches every piece that changed, for every page and language, not only the page the visitor is on.

Just in time is met by what is not sent: a piece that did not change is never sent. Fetching a page's piece only when the visitor goes there saves little on top, and only for a site well behind its registry. It costs a page that can be one version while the atoms and blocks under it are another. A site is rebuilt when its registry changes ([0006](0006-first-paint-from-a-snapshot.md)), so it is seldom far behind. The keys allow fetching by page later, with no change to the protocol.

This does not change when an owner of state activates. That stays the plan's job ([0013](0013-just-in-time-activation.md)).

### 4. Last good

One kept copy of the whole definition, under the same storage name and size limit as today. Never one per piece.

- It is written only after a whole set matched, passed the check and drew. It carries its `index`.
- A set that cannot be drawn is dropped, with one line. The site keeps drawing what it drew and tries again when the index changes.
- A page still draws first from its build. When the index arrives, the site starts from the build or the kept copy, whichever matches more pieces, and fetches the rest.
- With the registry down, it draws the kept copy, as today.

### 5. App state goes live as `def:app`

`def:app` holds the contract (slices, actions, calls, maps, APIs) and the plan. They are one piece so that a name and its slice can never arrive apart. It is in the index, so a page that reads a new slice swaps in together with that slice.

The contract layer gains `setContract`, beside `setPlan`. It takes each owner whole or not at all.

| Owner | What the running site does |
|---|---|
| No code, every call its actions name is in the build and the same, and nothing to do with the visitor | Takes its new slices and actions |
| It has to do with the visitor's state (below) | Keeps what it was built with. A new name answers `absent`. One line says so |
| No code, but an action names a call the build lacks or holds differently | Keeps what it was built with. A new owner answers `absent`. One line says which call |
| Has code, in the build or in the registry | Keeps what it was built with. A new owner answers `absent`. One line says it needs a build |

- **Calls, APIs and maps never change live.** The live definition lists them ([0127](0127-scale-steps-apis-and-maps-register-through-the-door.md)), and a running site does not act on a change to one. The client that sends them was written by the build. So a writer at the registry cannot send a visitor's browser to a new address, or send a call another way.
- **Code and what it declares travel together.** An owner with code was written against its own slices. No code comes over the socket, and [0034](0034-owner-code-changes-need-the-maintainer.md) stands.
- A site's own helper ([0084](0084-a-sites-own-helper-is-steps-not-code.md)) is steps, not code, and arrives in `def:library`.

#### What has to do with the visitor changes only with a build

**This narrows what was agreed above, and the maintainer has not seen it yet.** A security review found that a live change to the visitor's state could keep a visitor's value after they had gone ([0060](0060-the-signed-in-visitor-and-the-gateway.md)). So a running site takes no such change.

An owner of state has to do with the visitor when, as the site holds it or as the registry offers it:

- it has a slice marked `visitor`, or one inside or around such a slice;
- it has an action that writes into such a slice, or reads one;
- it has an action that makes a visitor's call and passes anything on, in `sets` or `runs`;
- it has an action that runs one of those, or is run by one, to any depth;
- it has a slice that one of those actions writes.

Such an owner keeps what it was built with, and a new one answers `absent`. So which slices are a visitor's is always what the site was built with, at every load, whether or not the registry answers. A visitor's call that nothing is done with, and every owner none of this reaches, change live as above.

Pages follow live too, and the check reads a page against the contract that came with it. So the layer reads that contract before the page is drawn, also for a site that follows only `definition`. Where the contract and the build differ, the layer shuts what the build holds as public, until a build:

| The registry has | This site |
|---|---|
| As the visitor's, a slice the build holds as public | Writes nothing more into it. An action that sets it is not done |
| As the visitor's, a call the build makes as public | Does not make it, and drops the answer it had. An action that makes it is not done |
| An action that no longer writes one of its inputs to public state, where the build still does | Does not do the action. The door has judged every input the registry's action does write there, and a fixed value is no one's |

One line on the console says each. A site with no sign-in is left alone. A React app that reads pages with `usePageData` is covered only where it hands the app state to `setContract`, as `followDefinition` does with `onApp`.

When a site holds a value and the declaration changes:

| Change | The value |
|---|---|
| Slice added | Starts at `initial`, or at a kept value that fits |
| Only `initial` changed | Kept. Registering again never resets ([0012](0012-state-slices-keys-and-owners.md)) |
| Shape changed, value still fits | Kept |
| Shape changed, value does not fit | Back to the new `initial`, with one warning, as for a kept value today |
| `keep` or `shareAcrossTabs` changed | Back to `initial`, and the old stored copy is deleted |
| A constraint on it changed ([0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)) | Kept when it still fits, else back to `initial`, with one warning, as for a shape. A constraint travels in `def:app` and changes live with the owners that name it; an owner kept as built keeps its constraints, and an owner whose constraint uses a rule the site was built without is kept as built |
| Slice or owner removed | Taken out of memory, unless it has to do with the visitor. Its names answer `absent`. The stored copy is left, so a rollback finds it, and its shape is checked when read |
| An action's call still on its way when its action or slice changed | Its answer sets nothing |

The list of owners that have been active still only grows.

### 6. The other ways of following

- **`inregister draw --follow`** stays on `definition`. It is one server following one registry, and it needs the whole of it.
- **A site fixed at build** ([0089](0089-a-site-may-be-fixed-at-build-time.md)) follows nothing, as now. `generate` writes no `index` for it.
- **`followBrand`** and the registry's own `/pages/` are unchanged.
- **A project** needs nothing new. Pieces travel on the socket #380 opens.

## What happens to sites already running

Nothing. Every key they follow stays and holds what it held. Deploy the registry first, as always.

A site takes the new way by moving to `followDefinition` and building again.

- A site built before this has no `index` in its `definition.json`. `followDefinition` follows `definition` for it.
- A registry from before this has no `index` key. `followRegistry` learns to tell its caller that a key is not there, and `followDefinition` then follows `definition`.
- A registry newer than the site's release may differ in many pieces. The site then fetches most of them, at about today's cost.

## Turned down

- **Leave `definition` alone and only compress the socket.** It would take a change to about 176,000 bytes, but every load and every change still sends the whole. Compressing each large message for each visitor also costs the one replica processor time. It can still be done later for `definition`.
- **The cut in the issue: atoms, one key per page with its compositions, words, assets.** Shared blocks would be copied into many page keys, and one change to the shell would send each copy.
- **One key for all blocks.** One block change would send 163,845 bytes.
- **Separate keys with no index.** A key that did not change is not sent again, so a site cannot tell whether what it holds goes together.
- **Pieces fetched over HTTP by hash.** It would cache well and compress for free. It adds a second way for changes to arrive, apart from the socket ([0004](0004-one-state-registry-register-and-listen.md)), and a second thing a project must let in.
- **A page's pieces only when the visitor goes there.** See point 3.
- **App state inside `definition` only.** A slice change would send everything, and a site that draws its own screens would take it all for 7,046 bytes of state.
- **A key for each owner.** Actions run other owners' actions and the plan spans them all, so they would have to arrive together anyway. The whole is small.
- **Calls live too.** It needs a client that reads addresses at run time, and hands every writer the visitor's browser.

## Not decided here

- **`brands`** is 189,717 bytes on every load and every brand change. It is already a key of its own.
- **Card text for people and tools** is a large part of `entries`, and a running page does not read it. [0089](0089-a-site-may-be-fixed-at-build-time.md) already trims it for a fixed site. Trimming it for every site is its own choice.
- The per key switch for following live that [0012](0012-state-slices-keys-and-owners.md) mentions is not added.

## Order of building

Two lanes. The registry lane goes first with one shared step, then both run side by side.

| Step | Registry lane | Web lane |
|---|---|---|
| 1 | `piecesOf` and `assemble` in `packages/definition`, with a test that assembling the pieces gives the definition back | (waits for the shapes) |
| 2 | `/live` serves `index` and `def:*`, worked out once for each version. `generate` writes `index`. A test holds that the sample's build and registry give the same hashes, fonts aside | `followRegistry` tells of a missing key. `followDefinition`, with tests for out of step, timeout, fallback and last good |
| 3 | Deploy the registry | `setContract` in the contract layer (#382), after #381, with a test for each row of the two tables |
| 4 | | The demo site, `tools/live-site`, `docs/using-in-a-site.md` and the gap map move to `followDefinition` |

No new door rule and no new check code.

## Consequences

- A change costs about what changed, plus an index that grows with the number of blocks and pages.
- A site never draws a mix of two versions.
- A new owner made of declarations alone works on open pages. One with code, or with a new call, still needs a build.
- A writer's change to actions reaches visitors at once, with no build in between. It can only use calls the site already has.
- The registry keeps and compares about a hundred more keys for the sample.
