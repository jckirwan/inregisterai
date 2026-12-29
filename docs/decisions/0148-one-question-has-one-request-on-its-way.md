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
11. **A signal says which version the data has, and a page that holds that version does not ask.** A version is a whole number, 0 or more, that only grows. A backend gives one with every `POST /changed`. A call's `changes.version` names the field at the top of its answer that holds it. The registry sends a tag made from the version and the key it goes on: the value is `<count>:<tag>`. The page makes the tag of the answer it holds and compares the two.
    - A signal about one entry goes on that entry's key. A signal about the whole call goes on the call's own key, and on its `any` key for the entries that follow that.
    - The `any` key has a tag only when the whole call alone was signalled. When an entry was, the value is the bare count. It never says which entry changed, because anyone may follow it.
    - The registry joins signals within 250 milliseconds and sends the greatest version. It never sends a lower one after a greater one. So of two tags on one key, the page goes by the last.
    - A request on its way is waited for first, up to the call's `wait`. The answer must fit what was said of its entry and what was said of the whole call.
    - An answer also has the change when it was asked for after the signal about the whole call was heard, or when the tag is of an earlier version that an action here made.
    - The same tag takes away only the ask this signal would have caused. An answer that is old for another reason is still asked: an action marked it, its `fresh` time passed, the connection was lost, or its last request failed.
    - Everything else asks: no tag, another tag, a salt that is not known or has changed, or an answer whose field is not such a number.
    - The check holds it. A call with `changes` names its `version` (IR689), and that is a number at the top of what the call `returns` (IR687).

    The backend has three duties. It gives every change to an answer a greater version than any before. It signals after the change can be read. A version for the whole call is greater than any version an entry of it had before: one count shared by all entries gives that. **A version must not be a secret.** The tag does not hide it. The salt is public, so someone who already holds an entry's key can try likely versions until one matches.
12. **An action says which versions its change made, and an answer that has them is not asked for again.** An action's `version` names the field at the top of its call's answer: one number, or a list of them. With rule 11, an action and the signals for its change are one request for each entry, whichever comes first.
    - It counts only for an answer asked for after the write was sent. That is so when the signal came first. An older answer cannot have the change.
    - Such an answer has the change when no version in the list is greater than its own. It also has it when its own is in the list and its entry is followed: the list may be about several entries, and if this one has more to come, its own signal says so.
    - It has the change as well when the page had asked because of a signal about the whole call, and that signal's tag is of a version in the list.
    - A request on its way is waited for first, up to the call's `wait`.
    - An action that this one `runs`, and that only changes state, goes by the same versions.
    - Everything else asks: a list that is empty or has anything else in it, a failed request, and an answer that is old for another reason. An action that is refused marks nothing old, as before.
    - The check holds it (IR688). An action whose call writes, and whose `invalidates` names a call with `changes`, names its `version`: a number or a list of numbers at the top of what the call `returns`. On any other action it is an error, as other settings that can do nothing are (IR622, IR628).

    The backend has one more duty. The answer to a write gives the version of every entry that write changed, and not a later one it happens to read. An entry left out may stay old on the page until its own signal comes.

`migrate upgrade` cannot add a version, because only the backend can send one. It lists each call and action that needs one, with what the backend must send. A call that cannot have one gives up `changes`, and is asked again when its `fresh` time has passed.

A site whose `follow` hands no value on to `onSignal` asks at every signal. The console says so, once for the page.

## What changes in 0098

Point 3 there says a stream ends when the last one to show the answer stops. Rule 6 replaces that sentence: it ends a moment later, unless one comes back. The rest of 0098 stands. A backend may hold a stream for a quarter of a second after the page let go of it. When what is asked changes quickly, as while someone types a search, a few streams may be open together for that long.

## What holds it

- `packages/web/test/one-request.test.ts` has a test for each rule.
- `packages/service/test/changed-page.test.ts` starts a registry and has a page follow it over `/live`: the same version asks nothing, another asks once, and one with none is refused. An action with its signals is one request for each entry in both orders: for one entry, several, the whole call, and signals joined into one.
- `packages/web/test/cache-live.test.ts` holds the rest of what a stream does.
- `bun run live-site` loads each page of the demo site and fails when a page makes the same request twice as it loads.
- `bun run wake-cost` wakes a page primed with a server's answers, marks them old, and fails when a call is asked more than once.

## Not covered

One case is left where an action and the signal for its change ask twice. The two are never together, and the page never keeps old data for it:

- **An entry past the first 16 of one call on a site, when the signal comes after the action's answer.** The registry lets one address follow 20 keys, so a page follows its own key for 16 entries of a call. The entries past those follow the `any` key, which does not say which entry changed. So each of them is asked once more. When the signal comes first, the entry the action changed is asked once (rule 12). A signal about the whole call asks once in either order. It is left open on purpose. A key that names entries would let anyone watch which entries change and when, with no limit, and match guessed inputs against them. The limit of 20 keys is there to stop that.

The page also asks once more than it had to when it has too little to go by. That is rare, and again never leaves old data:

- It remembers the last 32 actions and the last 32 signals about the whole call, for each call.
- Two changes to the whole call by two writers, joined into one signal that is heard before the first writer's own action ends, may be two requests.
- A registry that started again, or a page that lost its connection, has nothing to compare with.
- A page and a registry of different releases ask as they did before versions.

These stay, and each is right to:

- **Who is signed in, asked again by `check()`,** may be sent beside an earlier ask. It stays because someone may have signed in since the earlier one was sent, so its answer cannot be believed (0075). A tab told of a sign-in by another tab does the same.
- **A connector that takes no notice of its signal** may still have an old request out when the next one is sent. It stays because only the site's own code can stop that request: the page has let go of it, and waiting for it could be waiting for ever. The generated client's own `fetch` heeds the signal.
- **The gateway's one retry** sends a call once more after a session was renewed. It stays because the first was refused and gave no data, so the second is the only one that answers. It begins after the first has ended.

## Options weighed

- **List each changed entry on the `any` key,** by the start of its hash and with its tag. It would close the case above. A security review refused it: anyone may follow that key, so they could watch every entry of a call at once, and match guessed inputs against the hashes offline.
- **Let a version be a text, or be left out.** Any backend could be followed at once. But of two texts nothing says which is later, so signals close together carry no tag, and a call with none is asked twice for each change with nothing to say so.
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

- A site hands the live key's value on to `onSignal`. One written before this hands on nothing, and asks each time. The console says so.
- A definition whose call has `changes` and no version is refused until its backend sends one. An answer that was a list becomes an object that holds the list and the version.
- An action that reads is held to its call's `wait` and to what the call `returns`, as a page's data is. Before, a slow or ill-fitting answer to an action was let through.
- An entry with a live key of its own is no longer asked again when some other entry of its call changes.
- A browser also sends a preflight (`OPTIONS`) before a call to another origin that carries a token. It is the browser's, and is not a second request for the data. A count of requests must leave it out.
