# 0112. An outside link may leave out the drawn new window mark

**Status:** Accepted, 2026-12-26, with the merge of #394. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: atoms (`outside-link`)

## Context

[0048](0048-where-a-link-opens-quiet-edges-short-text-buttons-and-pictures-from-answers.md) gives a link that opens a new window two things: words a screen reader hears after its name, and, where the block shows icons, the brand's symbol after its words. Some designs draw no symbol, such as a row of names in a footer. A use could only swap the symbol for an icon of its own, and a picture as the link already draws none.

## Decision

`outside-link` takes `newwindowmark`: `show`, the default, or `none`. With `none` no symbol is drawn. The `newwindowlabel` words are still required (IR136) and still read after the link's name, so nothing a screen reader hears changes.

This replaces one part of one sentence of 0048, that a block which shows icons draws the symbol "unless the use names an icon of its own": a use may now also leave it out. The rest of 0048 stands.

## Consequences

- Every existing link draws as before.
- With `none`, a person who can see is not told a new window opens. WCAG 2.2 AA does not ask for it (3.2.5 is level AAA), but it helps people. Say it in the words or near the link where that matters.
