# 0140. Messages apart from constraints

**Status:** Accepted, 2026-12-30, #399. The first choice below is what the product does today, so nothing is left to build
**Waits for:** the maintainer to agree that these messages stay words of the page.
**Box:** Content, language and region: messages.

## Context

[0054](0054-a-fourth-layer-content-language-and-region.md) puts messages in this layer: what a person is told. The words of a constraint are built ([0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)). What a person is told when a call fails, a list is empty or something is loading is said today by each page or composition: a word bound where the state says so, in an `alert`, a `busy` label or a text slot such as `loading` and `failed`. Those are words like any other. They follow the registry live, in every language.

No record says whether these should be a further kind, found by name as a constraint's words are.

## The choice

1. **Leave them as words each page gives.** Nothing is built. A message is where it is shown, and the page says what it means there.
2. **Give a call named messages**, `message.<call>.failed` or a shared `message.failed`, with the product's words in the base ([0139](0139-the-base-of-words-is-the-products.md)), shown by whatever block shows the outcome.

The first is recommended, and is how the product is documented now: [what a person is told about a call](../definition-format.md#what-a-person-is-told-about-a-call). The check already holds the part that could be forgotten: a page whose call follows shared state must read its status, so a wait and a failure are said (IR665). A failed call, an empty list and a wait say different things in different places, and no block draws them on its own, so a name alone would not show them.

## For the maintainer

Should what a person is told about a failed call, an empty list or a wait stay words each page gives?
