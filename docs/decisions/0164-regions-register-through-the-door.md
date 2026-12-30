# 0164. Regions register through the door

**Status:** Accepted, 2026-12-30 (#485, part of #399). Built as proposed below. A definition with no regions is drawn as before.
**Waits for:** the maintainer to agree to the three choices at the end.
**Box:** Content, language and region: the content registry, formatters.

## Context

[0054](0054-a-fourth-layer-content-language-and-region.md) puts regions in this layer, and [0067](0067-formatters-by-name-in-the-content-layer.md) made the page drawer take one. Nothing registers one. A site gives `region` in its own code or gets none, the registry cannot say which regions a company writes for, and `ir-page` had no way to be given one. The atoms that write a value on their own read the language alone, so a page for New Zealand could show one date each way.

## Decision

- **`inregister.json` may say `regions` and `defaultRegion`.** `regions` is a list of codes: two capital letters, or the three digits of a wider area. `defaultRegion` is one of them. With neither, the language alone decides, as today.
- **They go through the door as languages do.** Any writer may add a region and set the default one. Only the maintainer takes a region out (IR907), and never the default one (IR908), as with a brand ([0135](0135-pages-keep-their-own-routes-and-the-door-takes-out.md)).
- **The check holds them.** IR228: a code that is not a region, one listed twice, or something that is not a list. IR229: a default that is not listed.
- **The reader's region wins.** A page is written for the region it is given (`<ir-page region>`, `region` in `renderPage`, or the drawing service), or else for the default one. A region the definition does not list is still written for: a reader is not refused their own dates.
- **The registry serves a page for each listed region only**, at `/pages/<name>?region=` and as `page:<name>:<language>:<region>` on the live socket. It holds what it draws, so a list bounds how much it can be made to hold.
- **The page says its locale beside its `lang`,** as `data-ir-locale`, when it has a region. `amount`, `date-time`, `day-grid` and the counts on `button` and `link` read it. An open page follows a change of language or region in place.
- **A region changes how a value is written, never which words are shown.** Words for one place are a language, such as `pt-BR`. A region is never a brand's (0054).

## Consequences

- A change to the default region changes every page that is given none, live, with no code deployed.
- A site that already passes `region` is drawn as before, except that its atoms now follow it too.
- Only the web reads `defaultRegion`. Formatters are built for the web alone so far (0067), so the outputs for phones and .NET have nothing to write with it yet.

## For the maintainer

1. May any writer set the default region, as any writer may add a language? It is proposed that they may, since it can be set back in one change.
2. Should a reader's region that is not listed still be written for? It is proposed that it should.
3. Should a region ever have words of its own? It is proposed that it should not, since a language such as `pt-BR` does that.
