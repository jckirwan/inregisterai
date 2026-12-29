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
11. **A signal may say which version the data has, and a page that holds that version does not ask.** A backend gives a `version` with `POST /changed`. A call's `changes.version` names the field at the top of its answer that holds the same thing. The registry sends a tag made from the version on the entry's own live key: the value is `<count>:<tag>`, not `<count>`. The page makes the tag of the answer it holds and compares the two.
    - A request on its way is waited for first, up to the call's `wait`.
    - The same tag takes away only the ask this signal would have caused. An answer that is old for another reason is still asked: an action marked it, its `fresh` time passed, the connection was lost, or its last request failed.
    - Everything else asks, as before: no tag, another tag, two signals with different tags, a signal on the call's own key or its `any` key, a salt that is not known or has changed, a call that names no version, an answer without the field, or a field that is empty, longer than 128 characters or not a safe whole number.
    - The check holds the field: text or a number at the top of what a reading call `returns` (IR687). The field is new, so no older definition is refused and `migrate upgrade` has nothing to do.

    The backend has two duties. It gives every change to the answer a new version, and it signals after the change can be read. **A version must not be a secret.** The tag does not hide it. The salt is public, so someone who already holds an entry's key can try likely versions until one matches.
12. **An action may say which version its change made, and an answer that has that version is not asked for again.** An action's `version` names the field at the top of its call's answer that holds the version the change made. It is the same version the calls in `invalidates` give in the field their `changes.version` names. When the action ends, the page compares the two as texts, so 7 and "7" are one. With rule 11, an action and the signal for its change are one request, whichever comes first.
    - It counts only for an answer asked for after the write was sent. That is so when the signal came first. An older answer cannot have the change. If it has the same version, that is another entry's own count, which happens to stand at the same number.
    - A request on its way is waited for first, up to the call's `wait`. When a signal with a version waits as well, the answer must fit both.
    - An action that this one `runs`, and that only changes state, goes by the same version.
    - Everything else asks, as before: an action that names no version, an answer without the field, a version rule 11 would not take, a call that names no version, another version, two actions with different versions, a failed request, and an answer that is old for another reason. An action that is refused marks nothing old, as before.
    - The check holds the field (IR688): text or a number at the top of what a writing call `returns`, on an action whose `invalidates` names at least one call with a `changes.version`. It is an error, as other settings that can do nothing are (IR622, IR628). The field is new, so no older definition is refused and `migrate upgrade` has nothing to do.

    The backend has one more duty. The answer to a write gives the version that write made, and not a later one it happens to read.

## What changes in 0098

Point 3 there says a stream ends when the last one to show the answer stops. Rule 6 replaces that sentence: it ends a moment later, unless one comes back. The rest of 0098 stands. A backend may hold a stream for a quarter of a second after the page let go of it. When what is asked changes quickly, as while someone types a search, a few streams may be open together for that long.

## What holds it

- `packages/web/test/one-request.test.ts` has a test for each rule.
- `packages/service/test/changed-page.test.ts` starts a registry and has a page follow it over `/live`: the same version asks nothing, another or none asks once, and an action with its signal is one request in both orders.
- `packages/web/test/cache-live.test.ts` holds the rest of what a stream does.
- `bun run live-site` loads each page of the demo site and fails when a page makes the same request twice as it loads.
- `bun run wake-cost` wakes a page primed with a server's answers, marks them old, and fails when a call is asked more than once.

## Not covered

An action's `invalidates` and the backend's signal for the same change still ask twice in these cases, one after the other and never together. Each asks because the page cannot tell that it has the change:

- **The contract or the backend gives no version.** This is how it was for every call before rules 11 and 12. The backend must give every change a new version. A page takes the same version to mean the same data, so a change that keeps the old version may not be shown until the answer's `fresh` time has passed.
- **More than 16 entries of one call on a site.** Those past the 16 follow the call's `any` key. It speaks of every entry, so it never has a tag, and a signal after the action's answer asks again. One before it does not (rule 12).
- **A signal about a whole call.** It names no entry, so it has no version.
- **An action that changes more entries than it gives a version for.** Its answer has one version. Another entry it changed has a version of its own, so when its signal comes first it is asked for twice.
- **Signals close together that do not agree.** The registry joins those within 250 milliseconds into one. When they gave different versions, or one gave none, it passes on no tag.

These stay, and each is right to:

- **Who is signed in, asked again by `check()`,** may be sent beside an earlier ask. It stays because someone may have signed in since the earlier one was sent, so its answer cannot be believed (0075). A tab told of a sign-in by another tab does the same.
- **A connector that takes no notice of its signal** may still have an old request out when the next one is sent. It stays because only the site's own code can stop that request: the page has let go of it, and waiting for it could be waiting for ever. The generated client's own `fetch` heeds the signal.
- **The gateway's one retry** sends a call once more after a session was renewed. It stays because the first was refused and gave no data, so the second is the only one that answers. It begins after the first has ended.

## Options weighed

- **The name of the change, in place of a version.** The page sends a random name with each write, the backend gives it back with `POST /changed`, and the registry passes on every name it joined into one signal. The page does not ask when all of them are its own. Two things are against it. A page would choose a value that is then sent to every other page on a shared channel. And each write would carry a new header, which every other origin (CORS) and the gateway must let through.
- **Leave the repeat as it is.** Never old data, and one request too many for each change a person makes.
- **Believe the action's version whatever answer has it.** No need to know when the answer was asked for. But two entries that each count their own changes often stand at the same number, and an action that changed both would leave one of them old.
- **Join the request on its way when a call is marked old.** One request fewer, and a page that can stay on old data.
- **Stop the request on its way and ask again.** The backend still does the work of both, and the reader waits longer for a first answer.
- **Ignore a second ask, or a signal, for a short time after an answer.** A real change in that time would be lost.
- **Share one cache between two layers.** No request twice, and one visitor's answer within reach of a layer that has another visitor, or a client for another address.
- **End a stream at the next task, not after a moment.** It covers an effect run twice, but not a page that is drawn again over several turns (0147).
- **Give a reading action the answer the cache holds.** No request at all, and a "refresh" button that does nothing.

## Consequences

- A site hands the live key's value on to `onSignal`. One written before this hands on nothing, and asks each time, as before.
- An action that reads is held to its call's `wait` and to what the call `returns`, as a page's data is. Before, a slow or ill-fitting answer to an action was let through.
- An entry with a live key of its own is no longer asked again when some other entry of its call changes.
- A browser also sends a preflight (`OPTIONS`) before a call to another origin that carries a token. It is the browser's, and is not a second request for the data. A count of requests must leave it out.
