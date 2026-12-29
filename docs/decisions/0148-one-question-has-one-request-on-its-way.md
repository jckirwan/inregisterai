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

## What changes in 0098

Point 3 there says a stream ends when the last one to show the answer stops. Rule 6 replaces that sentence: it ends a moment later, unless one comes back. The rest of 0098 stands. A backend may hold a stream for a quarter of a second after the page let go of it. When what is asked changes quickly, as while someone types a search, a few streams may be open together for that long.

## What holds it

- `packages/web/test/one-request.test.ts` has a test for each rule.
- `packages/web/test/cache-live.test.ts` holds the rest of what a stream does.
- `bun run live-site` loads each page of the demo site and fails when a page makes the same request twice as it loads.
- `bun run wake-cost` wakes a page primed with a server's answers, marks them old, and fails when a call is asked more than once.

## Not covered

- **Two pieces of news about one change.** An action marks a call old, and the backend also signals the change. The page cannot tell that they are the same, so the second may ask again after the first. It never asks beside it.
- **Two contract layers on one page** have two caches. A site makes one.
- **A client that takes no notice of its signal.** A request past its call's `wait`, or let go when a visitor leaves, is stopped by a signal. The generated client's own `fetch` heeds it. A connector that does not may still have the old request out when the next one is sent.
- **Who is signed in, asked again by `check()`,** may be sent beside an earlier ask. 0075 wants this: someone may have signed in since, so the earlier answer cannot be believed, and waiting for it would hold up the sign-in. A tab told of a sign-in by another tab does the same.
- **The gateway's one retry.** When the gateway answers that a session was just renewed, the generated client sends the call once more, after the first has ended.

## Options weighed

- **Join the request on its way when a call is marked old.** One request fewer, and a page that can stay on old data.
- **Stop the request on its way and ask again.** The backend still does the work of both, and the reader waits longer for a first answer.
- **Ignore a second ask for a short time after an answer.** A real change in that time would be lost.
- **End a stream at the next task, not after a moment.** It covers an effect run twice, but not a page that is drawn again over several turns (0147).
- **Give a reading action the answer the cache holds.** No request at all, and a "refresh" button that does nothing.

## Consequences

- An action that reads is held to its call's `wait` and to what the call `returns`, as a page's data is. Before, a slow or ill-fitting answer to an action was let through.
- An entry with a live key of its own is no longer asked again when some other entry of its call changes.
- A browser also sends a preflight (`OPTIONS`) before a call to another origin that carries a token. It is the browser's, and is not a second request for the data. A count of requests must leave it out.
