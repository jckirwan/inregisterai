# 0139. The base of words is the product's

**Status:** Proposed (#399). Built. It fills the base that [0054](0054-a-fourth-layer-content-language-and-region.md) draws for this layer, the way [0132](0132-the-base-config-is-the-products-with-one-neutral-brand.md) did for brands.
**Box:** Content, language and region: words and languages, messages.

## Context

Each layer is a base the product ships and an empty registry the customer fills. Words had no base. Yet the product itself has things to say: the word a formatter shows for a missing value, the forms of an ordinal number, and the message of each constraint rule. The check asked every site to write them, so each one did, from nothing.

## Decision

- **The base of words is in the product's base**, `packages/definition/base/words/<language>.json`, in English, Spanish and French. It holds `format.missing`, `format.ordinal` and `constraint.<rule>` for every rule. Nothing a page says by itself is in it.
- **A site's own word under the same key wins.** The base is under the definition's words, as the base brand settings are.
- **A key is filled only when every language of the definition then has it.** A definition with a language the base does not ship writes that word in that language, or in all of them, and nothing is left a word behind.
- **The base is never written into a site's files.** The door writes the site's own words. A site's word may be taken out, and the product's shows again. A word only the base holds cannot be taken out.
- **An unused base word is not warned of** (IR214).
- **A release copies the base** to `library/words/`. A release from before this has none.

## Consequences

- A new site has nothing to write for a missing value or a constraint. It writes its own where the product's words are not what it wants to say.
- IR208 and IR226 are now met with only in a language the base does not ship.
- The words a running site fetches include the base words of the rules it does not use. They are few.
- A native speaker has not read the Spanish or French.
