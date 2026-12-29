# 0148. One question has one request on its way, and a primed answer is an answer

**Status:** Proposed, 2026-12-29. Adds to [0023](0023-state-pieces-tiers-file-and-one-api-cache.md), [0088](0088-a-pages-call-may-follow-shared-state.md) and [0098](0098-a-call-may-stay-live-by-a-stream-the-site-holds.md).
**Waits for:** the maintainer to accept the rule, and to choose on the two cases under "Not covered".
**Box:** State: API

## Context

0023 gives a site one cache of backend answers, so two pages share a fetch. It did not say what happens when a call is marked old while it is being asked, or which asks count as the same question. Each writer could read that differently, and a few paths asked the backend twice for one reason:

- A call asked with no input and one asked with an empty input were two questions. So an answer primed one way was asked again by a page that wrote it the other way.
- An action that changed what a list is asked with, and marked the list old, asked the new question twice. So did an action that ran another one marking the same call old.
- A site showing many entries of one call heard one backend change on two live keys, and asked twice.
- A visitor's call that began as their sign-in arrived was asked again at once.

## Decision

A **question** is a call and its input, as they are sent. No input, an empty input and an input with no field set are one question.

1. **A question has at most one request on its way.** Whoever asks meanwhile joins it: a page, a second page, a read, a refetch, an effect that a framework runs twice.
2. **A primed answer is an answer.** Drawing over it asks nothing. It is asked again only when it is marked old, when its `fresh` time has passed, or when the backend says it changed.
3. **Marked old while a request is on its way, one more request follows it.** It never runs beside the first, and it is one however often the call is marked. The answer on its way may have been read before the change, and nothing in the browser can tell. Joining it could show old data for good.
4. **When the time of the change is known, a request begun after it is enough.** An action knows: its change is made before its new state is set. So what the page asks because of that state is not asked again. A visitor's arrival is the same.
5. **One change is heard once.** An entry goes by its own live key, or by its call's `any` key when it has none, and never by both.

## What holds it

- `packages/web/test/one-request.test.ts` has a test for each rule.
- `bun run live-site` loads each page of the demo site and fails when a page makes the same request twice as it loads.
- `bun run wake-cost` wakes a page primed with a server's answers, marks them old, and fails when a call is asked more than once.

## Not covered

- **A stream (0098) whose last listener leaves and comes back at once.** 0098 says the next one to show it asks again, since a change may have been missed. An effect that a framework runs twice in development meets this, and so does a page drawn again from a new definition. Ending the stream a turn later would remove the extra request. That changes 0098, so it is the maintainer's to choose.
- **An action's own call.** It is sent each time the action runs, and does not go through the cache. Two presses may be two orders, so the product does not join them. An action whose call only reads could join, if that is wanted.
- **Two pieces of news about one change.** An action marks a call old, and the backend also signals the change. The page cannot tell that they are the same, so the second may ask again after the first. It never asks beside it.
- **Two contract layers on one page** have two caches. A site makes one.

## Options weighed

- **Join the request on its way when a call is marked old.** One request fewer, and a page that can stay on old data.
- **Stop the request on its way and ask again.** The backend still does the work of both, and the reader waits longer for a first answer.
- **Ignore a second ask for a short time after an answer.** A real change in that time would be lost.

## Consequences

- An entry with a live key of its own is no longer asked again when some other entry of its call changes.
- A browser also sends a preflight (`OPTIONS`) before a call to another origin that carries a token. It is the browser's, and is not a second request for the data. A count of requests must leave it out.
