# 0032. Print looks are brand settings, and parts hidden in print come from a fixed list

**Status:** Proposed, 2026-12-13. Not built: the maintainer approves this record first.
**Box:** UI config and brand: base UI config, UI config registry; Components: page registry (the page drawer)

## Context

No block has a print look. A page whose type, colours and punctuation change in print cannot be drawn ([#76](https://github.com/jckirwan/inregisterai/issues/76)), which fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)). A print look is a new kind of brand setting, so it needs a record before any work starts ([0007](0007-brand-is-a-setting.md)).

Typing print styles into a page or a block would bring back the drift 0007 exists to stop.

## Proposal

- **A brand may set a print value for any of its settings.** It is written beside the brand, in `brands/<brand>.print.css`, with the same rules as a brand file: settings only, no selectors. It may name only settings the brand already has. The web output draws it inside `@media print`, for that brand only. A setting with no print value keeps its screen value.
- **The floors hold in print.** Every floor is measured again with the print values in place. A print value that breaks a floor is refused, as a screen value is (IR505).
- **Parts may be hidden in print, from a fixed list.** The page drawer hides, in print, the kinds of part that mean nothing on paper. The list is fixed by the product, not a brand setting, for example: the site's bar and navigation, drawers, dialogs, toasts, menus, and controls such as buttons and fields. A page may mark one node `print: hide` only when its block is on that list. Words and pictures of content are never on it.
- **Nothing is typed into a page.** No print class, style or value is written in a page or a block.
- **Motion stops in print.** No print value sets motion.

## Open questions for the maintainer

1. Is the fixed list of hidden parts right, and may a page hide one more part on the list, or does the product decide alone?
2. Punctuation that changes in print, such as a link's address written after its words: a brand setting (on or off), a fixed product rule, or left out?
3. Do phones need print values, or is print for the web only?
4. Is `brands/<brand>.print.css` the right place, or should print values sit in the brand file under a marked group?

## Consequences if accepted

- A print look can be matched brand by brand, with no change to pages.
- Every brand grows an optional print file, and the check learns to read it and measure its floors.
- If accepted, it extends 0007: brand settings then have a screen value and an optional print value.
