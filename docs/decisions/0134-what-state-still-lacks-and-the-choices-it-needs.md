# 0134. What the State layer still lacks, and the choices it needs

**Status:** Proposed, #399. Nothing here is built
**Waits for:** the maintainer to choose the shape of each part. Nothing here is built until then.
**Box:** State: effects and timing, constraints, API, the gateway, the signed-in visitor

## Context

Four lines of #399 cannot be built from the records as they stand. Each needs a choice.

## Effects and timing

Of the closed list in [0054](0054-a-fourth-layer-content-language-and-region.md), three are built: a value kept in the address ([0073](0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md)), a value remembered on this device (a slice's `keep`, [0012](0012-state-slices-keys-and-owners.md)), and timers within WCAG 2.2.1 (the toast's `timed-dismiss`, IR524).

Proposed for the rest, each built when a page needs it:

- **Debounce, throttle, delay, once** are keys on an event, beside `set` and `raise`: `"on value": { "debounce": 300, "set": { ... } }`. One of the first three, and `once` with any of them. The check holds the time between 100 and 2000 milliseconds. A person's press is never delayed.
- **Copy and share** are two behaviours on a button, `copy-text` and `share-link`, which raise `copied` or `shared` so the page can say so in a live region. They act only on a press.
- **Focus after moving between pages:** when `ir-page` changes page after its first, focus goes to the new page's main heading.

## File uploads over GraphQL

The contract sends no files at all, over REST or GraphQL ([0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)). So the first choice is not about GraphQL.

Proposed: a call may `take` a field of the shape `file`. The client sends the call's input with the files apart. The product builds no upload protocol: a connector is handed the files, and the GraphQL tool sends them as it already does ([0096](0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md)). A REST call with a file is sent as `multipart/form-data`. A gateway holds a size limit, and a file is never kept in state, in storage or in the API cache.

## A live stream for a call whose token the gateway adds

[0098](0098-a-call-may-stay-live.md) refuses it, and says it needs its own record and a need. Such a call stays live by `changes` today.

A design would have to show all of this: the gateway holds the stream to the backend, so the token stays on the server; the stream ends on sign-out, on a renewed session and on an expired token, also on another instance of the gateway; one visitor's stream can never be read by another; and streams per visitor are limited. A gateway that runs as a short-lived function cannot hold one. **Not proposed until a site needs it.**

## `date-range` and the `open-day` constraint

[0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md) already lets a page bind `@constraint.<name>.days` to the recipe's `unavailable`, so the closed days are written once. It also says `day-refusal` stays. The recipe shows why a typed day is refused as it is typed. A constraint is judged when an action is asked for, and a composition cannot name one for its own fields. Taking the helper out would lose those words until the form is sent, or need a new way for a field to be judged while typing.

The helper is kept, and the `open-day` rule now judges for it: see [0157](0157-one-judge-for-a-closed-day.md).

## Questions

1. Are the shapes for debounce and its kind, copy and share, and focus right?
2. Should the contract send files, as above?
3. Does any site need a stream through the gateway?
4. Is `day-refusal` to stay?
