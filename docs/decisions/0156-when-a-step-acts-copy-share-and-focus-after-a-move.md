# 0156. When a step of an event acts, copy and share, and focus after moving between pages

**Status:** Accepted, 2026-12-30, #399. Built for the web. One line changed by [0177](0177-an-overlay-may-open-by-itself.md): one behaviour may open a window by itself
**Waited for:** the maintainer's yes to the shapes below, given on 2026-12-30, which [0134](0134-what-state-still-lacks-and-the-choices-it-needs.md) proposed.
**Box:** State: effects and timing. Components: behaviours

## Context

[0054](0054-a-fourth-layer-content-language-and-region.md) lists what happens outside the page and when an event acts. A value kept in the address (0073), a value remembered on this device (a slice's `keep`) and a toast that goes by itself were built. The rest was not: a search asked the backend at every letter, a page could not copy a code or share a link, and after a move between pages focus was nowhere.

## Decision

### When a step acts

A step of an event may say when it acts, beside what it does:

```json
"on value": [
  { "set": { "local.words": "@event.value" } },
  { "debounce": 300, "books.search": { "words": "@event.value" } }
]
```

| Key | What it does |
|---|---|
| `debounce` | Acts once the event has been quiet for that long, on the newest one |
| `throttle` | Acts at once, then at most once in that time, on the newest one |
| `delay` | Acts that long after each event |
| `once` | Acts the first time only, for as long as the block is drawn. Goes alone or with one of the three |

- The three are in milliseconds, from 100 to 2000, and a step has one of them (IR161).
- **A press never waits, and a window never opens or closes late** (IR161). A press must show something at once. What goes by itself is `timed-dismiss`, which waits while a person reads it.
- **It is on the step, not on the whole event**, so what a person typed can be held at once while the question waits.
- A step that waits does not hold up the steps after it, and nothing waits for how it ended.
- It reads the page as it is when it acts. If its block or its page has gone by then, or the visitor has left, it does nothing. So what must not be lost is saved on `change` or a press, not after a wait.

### Copy and share

Two behaviours, on a button only:

- **`copy-text`** puts words on the clipboard. It raises `copied` once they are there, and `failed` when they are not.
- **`share-link`** opens the device's own way to share a link, this page's unless `to` names another. It raises `shared`. Where the browser has none it copies the link and raises `copied`. It raises `failed` when neither worked, and nothing when the person closed the share window.

[0134](0134-what-state-still-lacks-and-the-choices-it-needs.md) named only `copied` and `shared`. `failed` is added, since a browser may refuse, and a page with no word for that would say nothing or say something untrue. Only a web address is shared.

### Focus after moving between pages

When another page takes the place of the one shown in the same element, focus goes to the new page's rank 1 heading, or to the page when it has none. The page is not scrolled: that is the router's.

- Not on the first page, and not when the same page is drawn again for new words, data or a new definition.
- Only for a person who was moving: focus was on a link, on something that went with the old page, or nowhere. A person in a field or on a tab outside the page is left there.
- What the new page itself gave focus to keeps it.
- It holds for `ir-page` and for `drawPage`, which draw the same way. A site that makes a new element for each page does this itself.

## Turned down

- **Timing on the whole event.** The words typed would then reach the page late too.
- **A longest time for `debounce`.** `throttle` is that.
- **Doing what waits when the page goes.** It would write for a person who has moved on, or for a visitor who has left.
- **A setting to turn the focus move off.** What it is careful of covers the cases found, and a site that moves focus itself afterwards still wins.
