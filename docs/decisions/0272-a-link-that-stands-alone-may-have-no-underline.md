# 0272. A link that stands alone may have no underline

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (link, outside-link, heading); the check. Replaces the line of [0024](0024-per-use-looks-are-named-steps.md) that says a link keeps an underline, as [0065](0065-a-link-in-a-navigation-may-drop-its-underline.md) amended it. Also replaces the refusal in [0196](0196-buttons-links-tags-and-marks.md) of a link with no line on regular words: a link that stands alone is found by its place, not by its colour.

## Context

WCAG 1.4.1 asks for more than colour where colour is what tells a link from the words round it, which is in running words. A card's title, a navigation link or a list of links in a footer is not in running words. The rule asked every one of them for a line or a bold weight.

## Decision

- A link may set `underline` to `hover` or `none` at any weight and in any tone a brand holds readable. A person finds it by its place, by the pointer over it and by the focus ring.
- **IR197** refuses such a link, unless bold or heavy, where it stands among words on one line: a row, an inline list, or columns with an `auto` or `grow` block, that also holds a `text`, `highlight`, `inline-code`, `key` or `quote`. The check reads through rows, compositions and their slots, into a heading's `link` slot and into a stack that holds one item. A stack of more, or a card, starts lines of its own. A row that is down at every size is read as a stack.
- The check's rule replaces the two card rules that did this per use. The link atoms draw what they are asked.
- A link still has its line by default, so nothing looks different until a use asks.

## Consequences

A page of links can drop its lines. A sentence with a link in it cannot, unless the link is bold.
