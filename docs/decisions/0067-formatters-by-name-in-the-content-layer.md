# 0067. Formatters by name in the content layer

**Status:** Accepted, 2026-12-22, with the merge of #332. Issue #293. Builds the formatters box of [0054](0054-a-fourth-layer-content-language-and-region.md). Keeps [0009](0009-blocks-hold-no-words.md) and the named helpers as they are. One line is changed by [0101](0101-small-display-parts.md). Replaced in part by [0139](0139-the-base-of-words-is-the-products.md) and [0141](0141-four-rules-that-grew-while-closing-gaps.md). Changed by [0211](0211-more-named-operations-and-page-state.md).
**Box:** Content, language and region: formatters, the content registry

## Context

A real dashboard, rebuilt on InRegisterAi, still wrote its values by hand in three places: money with its own digits, percent, hours, decimals, short axis numbers ("12k"), English ordinals ("3rd highest of 12"), and a dash for a missing value. Three copies of one policy sat outside the content layer, so a language or a region could not change them and the check could not see them.

[0054](0054-a-fourth-layer-content-language-and-region.md) put formatters in the content layer and said they build on the platform's `Intl`, but left the list and the shape open. The `amount` atom used `Intl` for three kinds and nothing else could. Pagination wrote its page numbers with `String(page)`, so a language with its own digits read Western ones.

Named helpers ([helpers.json](../../definition/helpers.json)) were the nearest thing, but a helper is pure and knows no language: the same value gives the same answer on every page. A formatter's answer depends on the reader's language and region, and on the words of that language.

## Decision

- **A bind names a formatter with `as`.** `{ "$bind": "order.total", "as": "money", "args": { "currency": { "$bind": "order.currency" } } }`, or in the shorthand `"@order.total as money"` and `{ "@order.total as money": { "currency": "@order.currency" } }`. The bind carries the raw value; the content layer writes it for the page. A bind has `via` or `as`, never both (IR316). What it gives is always words, for a block's words, never a setting that wants a number (IR105).
- **A closed list of kinds, coded once on each platform:** `number`, `money`, `percent`, `duration`, `compact`, `ordinal`, `list` and `relative-time`. Each is written with the platform's own `Intl`: `NumberFormat`, `PluralRules` with ordinal rules, `ListFormat` and `RelativeTimeFormat`. A new kind is a change to the product.
- **A formatter is a card in `formatters.json`, registered by name:** a kind and its settings (`precision`, precision `steps` by size, `currency`, a duration's `unit`, `display`, a list's `join`, an ordinal's `word`) and worked `cases`, each with a value, a language and what it gives. The product gives one of each kind under the kind's own name. A company adds its own the same way in its own `formatters.json`, laid over the release's, as with helpers. Every platform's code must give every case; the web's test runs them all.
- **One word for a missing value per language: `format.missing`.** Every formatter shows it for a value that is left out, or that is not the kind of value it shows. No block holds a dash. Once any value on a page is formatted, the default language must have it (IR208); the other languages follow by IR210.
- **Ordinals come from words, picked by ordinal rules.** `Intl` gives the rule (one, two, few, other) but no words, so an ordinal formatter names a shared word with one form per ordinal rule and the number at `{count}`: `{ "one": "{count}st", "two": "{count}nd", "few": "{count}rd", "other": "{count}th" }`. The check holds that word to the language's ordinal rules, not its counting rules (IR212).
- **The region is the reader's or the page's, never a brand's (0054).** The page drawer takes `region` beside `language`, and writes values for both, such as `en` and `NZ` as `en-NZ`. Left out, the language alone decides.
- **The `amount` atom writes its three kinds with the same code**, so an amount reads the same as a value a page formats. **Pagination's page links** take their number from `page-window` and show it `as number`.
- **Sentences built from parts are words with blanks** (#293, second part): "3rd highest of 12" is the word `"{rank} highest of {count}"` with `rank` shown `as ordinal` and `count` `as number`, never strings joined in code. A word with forms takes its form from the raw number of its blank named `count`, even when a formatter writes it, so a formatted count still says "1 person". Filled with two blanks or more, one must be named `count` (IR209). When `count` is shown by an ordinal formatter, the form is picked by the language's ordinal rules, and the check holds that word's forms to them in every language (IR212).
- The check: IR314 a formatter that does not exist, IR315 a card that is wrong (a kind not coded, a setting its kind does not take, no worked cases), IR316 a bind that hands it the wrong things, IR208 a word it needs is missing, IR209 a word with forms and no blank named `count` to pick them.

## Consequences

- A value is written in one place. A language or region changes every page at once, and the check sees every formatted value.
- Helpers stay pure and the same everywhere. A formatter is the one place a language changes the answer.
- A definition built on the release must add `format.missing`, and the ordinal word if it formats ordinals, to its own words. The check says so.
- `relative-time` with no `now` reads the clock, so a page drawn on a server and again in the browser can differ by a step. A page that needs them the same hands `now`.
- Open: dates and times as their own kind, and units such as kilometres, are left for a later slice, researched the way the eight were.
