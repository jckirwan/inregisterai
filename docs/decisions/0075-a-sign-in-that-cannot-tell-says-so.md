# 0075. A sign-in check that cannot tell says so, and signs no one out

**Status:** Accepted, 2026-12-22, with the merge of #353. Narrows [0060](0060-the-signed-in-visitor-and-the-gateway.md).

**Box:** State: the gateway and the signed-in visitor.

## Context

The gateway asks a site's adapter whether a session is good. Three things went wrong.

- An adapter that threw was read as "not signed in". A short database fault cleared cookies and signed people out.
- A sign-out that failed was hidden. The page said signed out while the session lived on.
- With several copies of a site's server, only the copy that renewed a session knew it had. Another copy refused a late call with the old cookie and told the browser to clear its cookie, which could be the new one.

## Decision

1. **`undefined` means there is no such session. A throw means "cannot tell now".** When `token`, `refresh`, `subject` or `justRenewed` throws, the gateway answers 503, sets no clearing cookie, keeps no answer and ends nothing. The page treats it as no answer (5). If a session was renewed before the fault, the answer still carries the new cookie.
2. **A failed sign-out is told.** This browser still loses its cookie, and the page still forgets the visitor, because keeping private data on screen is the worse risk. The gateway logs it and answers 502 with `"ended": false`. `layer.visitor.signOut()` then rejects: it resolves only when the session was ended.
3. **A session the adapter does not know never clears the cookie.** The call gets 401 with no `Set-Cookie`. A dead cookie left in the browser does nothing.
4. **An adapter may add `justRenewed(session)`.** It says whether a refresh replaced this session a moment ago, on any copy. It answers yes or no, never the new session, and no once the person has signed out. On yes, a call or a session ask gets `409` with `ir-retry: once`, and nothing is refreshed or ended. The theft rule of 0060 still holds: a renewed session shown three times to one copy is ended.
5. **No answer is not an answer.** A timeout, a network error, or any error from `/session` but 401 signs no one out and removes nothing kept, and the page asks again, waiting longer each time. But `check()` is asked because someone may have just signed in, so with no answer a visitor shown until then is taken off the page and held as `unknown`: otherwise one person's data could stay up while calls carry another's cookie. Only `check({ routine: true })` keeps them shown, and not while an earlier sign-in is still unanswered: that suspicion lasts until an answer to an ask made since, or the sign-in ends. At first load, after 5 seconds with no answer the page may show the sign-in step: nothing kept is forgotten or shown, and it keeps asking, so a slow server ends on the right page without a reload. Only a real answer, `signedIn: false` or a 401, signs out and forgets. A late answer never overrides a newer sign-in or sign-out.
6. **Each storage area says whose its data is.** A tab's storage can outlive what other tabs did, so one shared marker could hand one visitor's data to the next. The subject is kept in `localStorage` and in `sessionStorage`, each beside its own data. A visitor's slice is read or written only when its area names the confirmed visitor; data with no such name is removed.
7. **A press waits for the answer.** An action that writes a visitor's slice, or makes a visitor's call, asked while the status is `unknown`, waits. It fails with a reason when no visitor is confirmed. It fails whole, also when it writes public fields too: half an action is worse than none.
   - **From a block on the page,** its binds are worked out again once the visitor's state is back, so "add c" adds to the kept list. What the event carried (typed, ticked) stays as it was. It fails instead, asking to try again, when the block is gone, or when the event carries a list and what the block shows has changed, because that list was built from the starting values.
   - **From `layer.run` with a value already worked out,** it cannot be worked out again, so in a site with any visitor slice it fails and asks to try again. With no args it runs. A caller may give `again` to work them out.
8. **Another tab's sign-in names its visitor.** A tab showing the same one changes nothing. A tab showing anyone else, or told no name, takes them off the page at once, drops answers still on their way, and holds as `unknown` until the gateway names someone. When its own answer names someone other than the message did, it says so once, and no one passes that on again.
9. **What a tab learns, the others hear.** A tab that finds a new visitor, or finds another one than it showed, says whose. A tab told no one is signed in says so, and a tab still showing a visitor forgets them. A change from one visitor to another takes the first from memory and the cache, leaves what storage holds for the second, and reads that back.
10. **What a visitor saw leaves with them.** When a visitor who was shown leaves, `ir-page` takes off everything it drew: answers, typed words, local values and open overlays. Typed words are kept aside, and given back only to the same visitor after they are confirmed. A site with no sign-in is not touched.
11. **What a visitor began stops with them.** A visitor's call on its way is aborted. A chain, the later steps of an event, and an action waiting for its owner stop with a reason. A refusal of a call begun before counts for nothing. While a `check()` of the site's own is unanswered, visitor calls and actions wait for it.
12. **Signing out forgets first.** The page and the other tabs forget, then the gateway is asked, with a time limit. An ask begun before it settles does not bring that visitor back, and the other tabs are told again. At the gateway, from the moment a sign-out is asked for a session, that copy never honours it again, whatever the adapter's `signOut` does: it is asked of no adapter for a token, a refresh or a subject, nothing of an answer already on its way is given, and no cookie is set for it. A session made from it, however late, is ended too. So **an adapter must give a new session at each sign-in**, which also stops session fixation. A signed-out session shown more than 10 seconds later is logged once, by adapter name, as a sign the adapter does not.
13. **Coming back asks again.** A page brought back from the back-forward cache holds, then asks. Where there is no `BroadcastChannel`, a tab looked at again asks. A visitor's shared slice names its visitor, and a tab showing anyone else ignores it.

## Consequences

- The gateway's marks are kept in memory, at most 10,000, the oldest out first. A copy that restarts, a session pushed out by 10,000 newer sign-outs, and every other copy rely on the adapter to refuse a signed-out session. A sign-out the adapter could not end is still answered `502` with `ended: false`.
- With no `BroadcastChannel`, a tab shows what it had until it is looked at, and a call made before then carries the newest cookie.
- A sign-out the gateway has not answered may still clear a cookie set after it, when the answer arrives.
- A call already at the API when its visitor leaves may still be carried out there.
- Kept visitor data from before decision 6 is removed once, at the next sign-in check.
- Adapters written before this keep working. One that throws for a bad session must answer `undefined` for it instead, or that visitor sees 503 until they sign out.
- A site with several copies should give `justRenewed`. Without it, a late call on another copy can still show the visitor as signed out until the page asks again, and an adapter whose `refresh` answers `undefined` for a replaced session still has that session ended there.
- Theft showings are counted by each copy on its own, so a thief spread over many copies gets more of them. No showing is ever answered with a session.
- A session that could not be ended must be revoked where it was made. The browser no longer holds it, so it cannot ask again.
