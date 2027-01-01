# 0089. A site may be fixed at build time, and ships what its pages reach

**Status:** Accepted and experimental, 2026-12-23, with the merge of #371. Replaced in part by [0128](0128-an-atoms-code-is-read-and-only-atoms-are-coded.md): a site's own atom may not make another atom, so naming one in its code is no longer a way to place it. `generate` still keeps what it names, as a caution. Replaced in part by [0221](0221-a-fixed-site-ships-the-rules-of-the-settings-it-gives.md): the stylesheet keeps the rules of the settings the site gives, not every rule of an atom it uses. Replaced in part by [0143](0143-a-page-gets-what-it-draws-from.md): the text for people and tools is left out for every site, not only a fixed one. Issue #365. Following a registry live is the normal way. This may change or go
**Box:** Components: page registry and block registry (what a site is handed from them). Releases

## Context

A site built on a release loads the atoms its pages use, but it also gets every atom's card and the whole atoms stylesheet. A site of about twenty atoms carries much it never draws. A site that follows its registry needs it: the next accepted change may use any atom. A site that does not follow one does not.

Following a registry live is what the product is for, so it stays the normal way. The four layers, the one door and the live keys do not change.

## Decision

- **A site says so in its own `inregister.json`:** `"fixedAtBuild": true`, or `{ "keep": ["slider"] }` to name blocks it places in code of its own. It is off unless asked for. A name in `keep` that is no block is refused (IR180).
- **Trimming is one step of `generate`, after the same check.** The registry, the shared list, `find`, `get`, `register` and the live keys stay whole, so an AI tool on the site still sees every atom.
- **What is reached** is every page, what each composition places, `madeFrom`, the names in `keep`, and the atoms a site's own coded atom names. It is worked out again at each build.
- **What goes:** the cards nothing reaches, the cards of the product's own helpers, the unused behaviour cards, formatters and variants, and the stylesheet rules that need a class only unused atoms write. `web/jsx.d.ts` types only the atoms kept.
- **What stays:** words, content, icons, images, brands and the runtime, since code and binds can ask for any of them. Where what a site's own code draws cannot be read, every atom is kept, and `generate` says so.
- **It is refused where a site follows a registry.** `generate` writes nothing when `INREGISTER_URL` is set. `inregister draw --follow` does not start ([0085](0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md)), since the server would draw from another definition than the browser has. A fixed page's `followRegistry` says why and follows nothing, so the page stays as built.
- **A mistake fails the build.** `generate` refuses if anything still asked for would be left out, or a built file of the release is missing. A left-out element placed in React code fails the type check.

## Consequences

- **It stops brand and word changes too, though it trims neither.** Such a site follows nothing, so a new colour or a corrected word waits for a build. That is a large part of what the product gives, and it is lost for a smaller file.
- The site imports `web/ir-atoms.css` from its generated folder in place of the release's.
- An atom placed only in hand-written HTML, on no page and not in `keep`, is not loaded and may have no rules. In plain HTML nothing but that list can know it.
- The choice is written in the files. `register` does not write `inregister.json`, so a tool at the door cannot turn it on.
- The runtime itself is not split. A budget test holds the sizes of a sample site.
