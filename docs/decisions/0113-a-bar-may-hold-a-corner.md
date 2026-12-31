# 0113. A bar may hold a corner

**Status:** Accepted, 2026-12-26, with the merge of #394. Issue #375. Changed by [0183](0183-notices-and-a-hugging-bar-may-stand-at-any-named-place.md) (proposed): other corners and a distance

**Box:** Components: atoms.

## Context

A page often keeps one control at a corner of the screen while it scrolls, such as a help link or a source link. No block did this. A `bar` at the bottom is the width of the page. The `notices` look of a `stack` is for short notes: it is as wide as an overlay and lies above drawers.

## Decision

`bar` takes `hug`. It is then only as wide as what it holds, at the reading end, with no line unless `edge` says `line`. With `stick: bottom` it is a control at the bottom corner.

No new block and no position setting ([0024](0024-per-use-looks-are-named-steps.md)). It stays a bar, so what holds for a bar holds for it:

- One on each edge of a page (IR128). So a page has one bottom corner, and no full bottom bar beside it.
- It takes its own room at the end of the page, so it covers nothing there.
- The page keeps that room clear when a control gets focus (WCAG 2.4.11).
- It lies under drawers, dialogs and toasts, and is not printed.

A bar with `hug` stays clear of a phone's safe area.

It is read and tabbed to where it is written. The card says to write it last. On a page that may be shorter than the screen, a `spacer` with `size: fill` goes before it.

## Consequences

The box has the page's surface behind it, so its words stay readable over what scrolls under it. A bare floating shape with nothing behind it is not offered. (Since [0122](0122-back-to-top-is-a-behaviour-and-a-recipe.md) one is, for filled buttons alone.) A corner at the reading start is not offered either.
