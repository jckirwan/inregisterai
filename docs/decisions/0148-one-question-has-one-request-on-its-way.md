# 0148. One question has one request on its way, and a primed answer is an answer

**Status:** Proposed, 2026-12-29. Adds to [0023](0023-state-pieces-tiers-file-and-one-api-cache.md), [0088](0088-a-pages-call-may-follow-shared-state.md) and [0098](0098-a-call-may-stay-live-by-a-stream-the-site-holds.md).
**Waits for:** the maintainer to accept the rule, with the change to point 3 of 0098 under "What changes in 0098".
**Box:** State: API

## Context

0023 gives a site one cache of backend answers, so two pages share a fetch. It did not say what happens when a call is marked old while it is being asked, or which asks count as the same question. Each writer could read that differently, and a few paths asked the backend twice for one reason:

- A call asked with no input and one asked with an empty input were two questions. So an answer primed one way was asked again by a page that wrote it the other way.
- An action that changed what a list is asked with, and marked the list old, asked the new question twice. So did an action that ran another one marking the same call old.
- A site showing many entries of one call heard one backend change on two live keys, and asked twice.
- A visitor's call that began as their sign-in arrived was asked again at once.
- A stream (0098) whose last listener left and came back at once was closed and opened again, and the call was asked again. A framework that runs an effect twice while developing does this, and so does a page drawn again from a new definition.
- An action whose call only reads was sent beside a request for the same question (#451).
- A site that asked who is signed in as it made the layer had the layer ask as well.

## Decision

A **question** is a call and its input, as they are sent. No input, an empty input and an input with no field set are one question.

1. **A question has at most one request on its way.** Whoever asks meanwhile joins it: a page, a second page, a read, a refetch, an effect that a framework runs twice.
2. **A primed answer is an answer.** Drawing over it asks nothing. It is asked again only when it is marked old, when its `fresh` time has passed, or when the backend says it changed.
3. **Marked old while a request is on its way, one more request follows it.** It never runs beside the first, and it is one however often the call is marked. The answer on its way may have been read before the change, and nothing in the browser can tell. Joining it could show old data for good.
4. **When the time of the change is known, a request begun after it is enough.** An action knows: its change is made before its new state is set. So what the page asks because of that state is not asked again. A visitor's arrival is the same.
5. **One change is heard once.** An entry goes by its own live key, or by its call's `any` key when it has none, and never by both.
6. **A stream outlives a short absence.** It ends 250 milliseconds after its last listener leaves (`LIVE_LINGER`), and not at all if one comes back by then. It is open all that time, so nothing is missed and nothing is asked again. If no one comes back it ends, and the next one to show the answer asks again, as before. When the answer is forgotten or the layer closes, it ends at once.
7. **An action that only reads asks through the cache.** It joins a request for its question, and others join its own. The answer is kept for all. With none on its way it always asks, since a press wants an answer from now. A call marked old on its way gives the action the answer after the change. Its own `invalidates` does not ask again for the answer it was just given.
8. **An action that writes never joins and is never joined.** Two presses may be two orders. The contract tells them apart: a call reads when its method is `GET`, or when it has no method and says `"reads": true` (0096). Every other call counts as a write.
9. **A page asks once, as it starts, who is signed in.** The layer leaves it to the site when the site has asked already.
10. **A page has one contract layer.** Two have two caches, so a question both ask is sent twice. When a second layer for the same contract reads from the backend while the first is open, the console says so, once for the page. They are not joined. Each has its own client, state and visitor, and an answer must not pass from one visitor to another. A layer that never reads, one that was closed, one on a server and one with another `keepAs` are not counted.

## What changes in 0098

Point 3 there says a stream ends when the last one to show the answer stops. Rule 6 replaces that sentence: it ends a moment later, unless one comes back. The rest of 0098 stands. A backend may hold a stream for a quarter of a second after the page let go of it. When what is asked changes quickly, as while someone types a search, a few streams may be open together for that long.

## What holds it

- `packages/web/test/one-request.test.ts` has a test for each rule.
- `packages/web/test/cache-live.test.ts` holds the rest of what a stream does.
- `bun run live-site` loads each page of the demo site and fails when a page makes the same request twice as it loads.
- `bun run wake-cost` wakes a page primed with a server's answers, marks them old, and fails when a call is asked more than once.

## Not covered

One repeat is open, and waits for a choice by the maintainer (#459):

- **An action's `invalidates`, and the backend's signal for the same change.** The call is asked once for each, one after the other and never together. The page cannot tell that they are the same. A signal is a count on a key (`changed:<call>:<hash>`). The hash names the entry, from the call and its `by` fields, and says nothing of what the entry holds. The count goes up once for each signal, and an answer does not carry it. So a signal that comes after the action's answer may be about a later change, and the page asks. Leaving it out could show old data for good. To end the repeat, something new must be sent. Two ways:
  - **A version.** The backend sends the version of the data with `POST /changed`, the registry passes it on, and the contract names the field of the answer that holds it. The page does not ask when its answer has that version already. With no version, or another one, it asks.
  - **The name of the change.** The page sends a random name with each write, the backend gives it back with `POST /changed`, and the registry passes on every name it joined into one signal. The page does not ask when all of them are its own and it has asked since. This adds a header to each write, which another origin and the gateway must let through.

These stay, and each is right to:

- **Who is signed in, asked again by `check()`,** may be sent beside an earlier ask. It stays because someone may have signed in since the earlier one was sent, so its answer cannot be believed (0075). A tab told of a sign-in by another tab does the same.
- **A connector that takes no notice of its signal** may still have an old request out when the next one is sent. It stays because only the site's own code can stop that request: the page has let go of it, and waiting for it could be waiting for ever. The generated client's own `fetch` heeds the signal.
- **The gateway's one retry** sends a call once more after a session was renewed. It stays because the first was refused and gave no data, so the second is the only one that answers. It begins after the first has ended.

## Options weighed

- **Join the request on its way when a call is marked old.** One request fewer, and a page that can stay on old data.
- **Stop the request on its way and ask again.** The backend still does the work of both, and the reader waits longer for a first answer.
- **Ignore a second ask, or a signal, for a short time after an answer.** A real change in that time would be lost.
- **Share one cache between two layers.** No request twice, and one visitor's answer within reach of a layer that has another visitor, or a client for another address.
- **End a stream at the next task, not after a moment.** It covers an effect run twice, but not a page that is drawn again over several turns (0147).
- **Give a reading action the answer the cache holds.** No request at all, and a "refresh" button that does nothing.

## Consequences

- An action that reads is held to its call's `wait` and to what the call `returns`, as a page's data is. Before, a slow or ill-fitting answer to an action was let through.
- An entry with a live key of its own is no longer asked again when some other entry of its call changes.
- A browser also sends a preflight (`OPTIONS`) before a call to another origin that carries a token. It is the browser's, and is not a second request for the data. A count of requests must leave it out.
