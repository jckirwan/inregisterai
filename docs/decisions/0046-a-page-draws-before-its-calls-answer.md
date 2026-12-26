# 0046. A page draws before its calls answer, and reads where each call is

**Status:** Accepted, 2026-12-14, with the merge of #154.
**Box:** State: API (calls, pending and failed answers). Components: page registry (the page drawer).

Adds to [0023](0023-state-pieces-tiers-file-and-one-api-cache.md), which gives a name four answers (ready, pending, absent, error) but says nothing of how a page shows a call that has not answered. Replaces nothing. Issue [#147](https://github.com/jckirwan/inregisterai/issues/147).

## Context

`ir-page` drew nothing until every call on the page's card had answered. A block could not tell that a call was still on its way. So a page was blank until its slowest call answered, and a call that failed left it blank for good. The React demo waited the same way. A site built from pages had to choose between a blank page and hand-written loading code, which is what pages are meant to replace ([0008](0008-pages-are-described.md)).

## Decision

- **A page is drawn at once.** Its calls start together, and each answer reaches the drawn page on its own. Only the parts that read that call are drawn again; the rest stays, with focus and what a person typed.
- **A page reads where each call is as `status.<name>`**, by the same names as `data.<name>`. It is one of three words: `pending`, `ready` or `error`. The words follow 0023's answers. Only a page may read it, as with `data` and `state`. The check knows the root: a name the page does not list in `data`, or a path inside a status, is IR302. No new code.
- **A part that reads a call's data waits for that call.** A node whose own `each`, `when`, settings or words read `data.<name>` is not drawn until that call is `ready`, and its slots and `otherwise` wait with it. A node inside a slot waits only for the calls it reads itself. So a part is never drawn half filled, such as a count with no number.
- **A failed call ends its wait.** Its status becomes `error`, its data is left out, and the parts that read it stay empty. The page draws a message from its words with `when` on `status.<name>`, and a busy part the same way while it is `pending`. Nothing is busy for ever: the cache gives up on a call after its `wait`, as before.
- **Each answer is reported.** `ir-page` raises `ir-data` with the name, the call and `ready` or `error` (with the reason), and says a failure on the console, naming the call. While any call is `pending`, the page's root carries `data-ir-waiting` with their names, so a test or a tool waits on a signal and not on a time.
- **The same in every target.** `drawPage` takes `status` beside `data`, and its handle has `loaded(data, status)` beside `update(state)`. Left out, a name with data is `ready` and one without is `pending`. A server drawing with no data draws the parts that need none.

## Consequences

- A page shows its frame, its words and its busy parts on first paint, and fills in as calls answer.
- A busy part is the `busy` block, with `role="status"`, so a screen reader hears it once. Filling in moves no focus.
- A site that relied on the page waiting for every call sees the page sooner, with the waiting parts empty until they fill. Words with a number from data no longer show an empty blank while they wait.
- The contract layer gains `loading(page)`, one answer for each name. `load(page)` still waits for all of them.
