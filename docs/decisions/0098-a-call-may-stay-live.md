# 0098. A call may stay live, by a stream the site's own tool holds

**Status:** Accepted, 2026-12-25, with the merge of #379. Adds to [0011](0011-one-doorway-to-the-backend.md), [0023](0023-state-pieces-tiers-file-and-one-api-cache.md) and [0096](0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md). Issue [#378](https://github.com/jckirwan/inregisterai/issues/378)
**Box:** State: API

## Context

A backend can say "this data changed" (0023), and each site showing it asks again. Some backends send the data itself, such as a GraphQL subscription or a socket of their own. The tools for that already hold the connection, sign in, and connect again after it is lost. What is missing is only the join to the contract's one cache.

## Decision

1. **A site may give a stream for a call:** `live: { "books.list": (input, sink) => stop }` when it makes the contract layer. The tool holds the connection. The product opens none, and has no new rule for what is old.
2. **The stream speaks for a call that exists.** `sink.next(answer)` is a newer answer. `sink.next(last => answer)` makes one from the last. `sink.changed()` says to ask again. An answer is checked against what the call `returns`, as a fetched one is. Pages and the definition do not change, and cannot tell which way an answer came.
3. **It is open while someone is looking.** It opens when the first part of a page shows the answer, before the fetch, so nothing falls between. It ends when the last one stops, and the next one to show it asks again. Forgetting an answer ends it too.
4. **The newest wins.** An answer from a stream lets go of a fetch still on its way, unless that fetch was made because something changed: then both are shown, the fetched one last. A change to the last answer is not made while one is on its way: the call is asked once more after it.
5. **The data does not go through the registry.** 0023 stands: the registry passes on that data changed, and never the data.
6. **Not for a call about the visitor, or one whose token the gateway adds.** A stream the site holds could outlive the visitor it was opened for, and the page never has the gateway's token (0060). The layer refuses both by name. Such a call uses `changes`. When a visitor leaves, no stream opens until the page has taken the new state in.

## Consequences

- GraphQL subscriptions are `live.ts` in the `api-graphql` and `api-apollo` recipes. Another tool, such as a socket or server-sent events, is a function of a few lines.
- Whoever writes a stream says `changed()` after a lost connection. The two recipes do.
- A signed-in visitor's data stays live by `changes`. A stream held open by the gateway needs its own record and a need.
- The `fresh` time still counts, so a stream that ended for good leaves an answer that is asked again when next shown.
