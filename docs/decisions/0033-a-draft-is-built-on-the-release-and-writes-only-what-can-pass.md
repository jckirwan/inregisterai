# 0033. A migration draft is built on the release and writes only what can pass

**Status:** Accepted, 2026-12-13 (by recommendation; the maintainer confirms at review). Replaces parts of [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md): the block cards, the long words, one key for each words, and the line that sets a setting. Partly replaced by [0097](0097-migration-may-change-a-site-after-one-yes.md) (proposed): a draft brand holds only the site's own settings.
**Box:** None: outside the three layers, by design, as 0026 is. It adds one generated file to the web target (components: atoms) for apps that draw their own screens.

## Context

Moving a real site over with `packages/migrate` showed five gaps in [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md):

1. `draft` wrote a block card for every React component of the site's library. Each card pointed at a `.tsx` file, and the check refuses that, because a block's web code is a custom element. No such card could ever pass.
2. The draft named no released library, so `find` returned nothing, and `register` cannot set the library.
3. `fix --word-call word` wrote `word('key')` calls, but nothing gave the app a `word()`.
4. Words the scan cut short were left out, and two keys with the same words, or two words on one line, stopped the codemod.
5. The codemod left a site's `:root` token block alone, though the draft brand held the same settings.

## Decision

- **The draft is built on the product's release.** `draft` names a released library in the draft's `inregister.json`: the one given with `--library-release` (a release folder, or its `library/` folder), or else the one release found in the project (an installed `@inregister/release` or `@inregisterai/release`, or a `library/library.json` up to four folders down). With several found, none is named, and the tool says so. The library's own shared list is what the site's components are matched against, unless `--against` names a definition.
- **The draft writes no block card.** A component whose name or alias is in the shared list uses that block. Every other component is a to-do item (code `component`): it names the shared block it looks like, if any, and the findings in its file. The to-do list is the check's refusals and these items, most findings first.
- **Long words are read back in full.** The scan keeps 57 characters and adds `...`. Both `draft` and `fix` read the rest from the source, from the finding's line on: to the closing quote for words in quotes, or to the next tag or `{` for text between tags. The words are used only when they start with exactly what the scan kept. The scanner and `findings.json` do not change.
- **One key is picked for repeated words.** When several keys hold exactly the same words, every one of them puts the same words on screen, so the answer is still exact. The key of the same screen is picked first, then the first in the words file.
- **Codemods see each other's changes.** Each reads the lines as the changes before it left them, so two findings on one line are both changed. Text wrapped over several whole lines becomes one word call.
- **`generate` writes `web/words.ts`:** a `WordKey` type with every key, a `Language` type, `setLanguage()`, and `word(key, values)`, which fills `{name}` and picks number forms. It is for an app's own code while it moves over. Blocks never use it. `fix --word-from <module>` adds the import of the word call where a file lacks it. With no import and no `--word-from`, the words are left alone, as a control is.
- **A token block can become the brand stylesheet.** With `--brand-css <generated web/brands.css>`, a `:root` block in the token files becomes `@import url('<path>');` only when it sets nothing but settings and the stylesheet's default brand sets every one of them to the same value. Anything above the block other than comments and imports leaves it alone, because an `@import` must come first. The colour findings on its lines clear with it. Without `--brand-css`, the reason a setting line is left alone says the option exists.

## Consequences

- A draft can pass the check once its to-do list is done. Nothing in it is there only to be thrown away.
- `find` and `get` on the draft see the release's blocks.
- `fix` clears more words: long ones, repeated ones, and ones that share a line.
- The release's shared list is read from its `shared-list.json`, a file, so the package still imports neither the release nor the scanner.
- `web/words.ts` is one more generated file. It holds every language's words, so an app that ships it ships them all.
