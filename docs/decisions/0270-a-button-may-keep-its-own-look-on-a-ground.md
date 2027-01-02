# 0270. A button may keep its own look on a washed, dark or picture ground

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (button, outside-link, overlay); the check. Amends [0090](0090-a-section-filled-with-the-action-colour.md) and [0091](0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md).

## Context

A dark area hands its words and fill to the buttons in it, and rings them. A use could not ask for a black button on a red card, or a red button on a black card without a white edge. A link drawn as a button was not read by IR528 at all, so a see-through one could be black on black and pass. On a bare overlay a button with no fill of its own drew the page's words on the scrim.

## Decision

- **`ownlook` on `button` and on an `outside-link` drawn as a button.** It takes back the brand's own button colours, kept under other names where the brand is set, and draws no ring of the area. WCAG asks the words to be readable, not that a button has an edge, so a fill that stands out little is allowed where its words read.
- **The check reads what is drawn.** IR528 holds the brand's own words on its own fill over each ground such a button stands on, at rest, under a pointer and pressed. It refuses only what cannot be read there.
- **A link drawn as a button is a button to IR528.** A definition that passed with unreadable words is now refused. No `upgrade` can choose for it.
- **On a bare overlay, a button with no fill of its own takes the scrim's words**, as the overlay already promises for all it holds. A brand that fills such a button keeps its words.
- The rules are written into the brand stylesheet only where a composition or variant asks.

## Consequences

A site that wants its brand's button on a ground says so on the use. The stylesheet is made from the definition, so a block drawn outside it gets the rules only if the definition asks too.
