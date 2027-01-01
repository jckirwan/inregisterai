# 0273. A heading may hold the link that is its words

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (heading).

## Context

A card's title that is also its covering link took an unseen heading and a link with the same words, heard twice. A heading takes no address, and one atom may not draw another's control (IR706, IR721).

## Decision

- `heading` has a slot, `link`, for one `link` or `outside-link`. The heading takes it in place of `text`, and is heard as one heading holding one link. IR198 refuses both, or neither.
- The link takes the heading's type, and its colour unless it names a tone. Its own settings, such as `underline` and `cover`, work as anywhere.
- No new link code: where the link goes is the link atom's business.

## Consequences

A title is one stop for a screen reader. A heading with a link is a little code in the heading, which only holds what is placed in it.
