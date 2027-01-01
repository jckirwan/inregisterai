# 0280. A window that leaves the page usable stays open at a press outside

**Status:** Proposed, 2027-01-02. Built for the web
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the block registry.
- Changes: [0240](0240-a-window-that-leaves-the-page-usable-is-left-by-a-press-and-more.md), its first consequence

## Context

0240 made a `dialog` or `drawer` with `modal: false` close at a press outside, as their words said any window of theirs does. But a window that leaves the page usable is there to be used along with the page: a side panel of notes, a find box, a list beside the thing it changes. The first press on the page it was left usable for put it away. The release before 0240 kept it open.

## Decision

- **In the `dialog` and `drawer` recipes, `outside` is false by default when `modal` is false.** Escape, the close button and the page's own buttons close it.
- **`outside: true` asks for the other way**, a window a press on the page puts away.
- A modal window is as it was: a press outside closes it, and `outside: false` holds it.
- The rest of 0240 stands. Such a window is still not held and not backed, and Tab goes out of it. `dismiss` written on an `overlay` by hand still takes `outside` as written.

## Consequences

- A site that registered the recipes after 0240 and counted on a press outside to close a non-modal window writes `outside: true`.
