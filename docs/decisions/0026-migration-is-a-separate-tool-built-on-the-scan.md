# 0026. Migration is a separate tool built on the scan

**Status:** Accepted, 2026-12-13 (by recommendation; the maintainer confirms at review). Partly replaced by [0033](0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md): the draft writes no block cards and names the release, long words are read back, one key is picked for repeated words, and a token block can become the brand stylesheet. Also partly replaced by [0097](0097-migration-may-change-a-site-after-one-yes.md) (proposed): nothing is written in the scanned project but by `fix`, and `findings.json` is the only tie to the scanner.
**Box:** None: outside the three layers, by design, as the scanner is ([0018](0018-the-scanner-measures.md)). It writes a definition for all three layers and changes none of their boxes.

## Context

A team that has scanned its app and wants to try InRegisterAi starts with a list of drift and an empty definition. Two jobs follow, and both are slow by hand or by AI:

1. Draft a definition from what the scan already found: tokens, shared components, words typed into screens, API calls (#27).
2. Fix the findings that have exactly one right answer, with no judgement needed (#29).

The scanner cannot do either. It measures, and it must not advertise the product ([0018](0018-the-scanner-measures.md)). Doing the jobs inside it would make it a pitch.

## Decision

- **A separate package, `packages/migrate`** (`@inregisterai/migrate`). The scanner never imports it, names it or links to it. A test holds this.
- **The only coupling to the scanner is `findings.json`** (its `formatVersion`, now 1) and, optionally, the scanner's own config file (`drift-scan.config.json`) for where the token CSS and the shared component package are. The package refuses a `formatVersion` it does not know, in plain words.
- **The check is the only rulebook.** The package runs the check on the draft and turns its refusals into the to-do list. It carries no copy of a rule and writes no check code of its own. A test holds this.
- **`draft` writes a new folder and nothing else.** It never writes into the scanned project, and refuses an output folder inside it. The draft holds: a brand from the project's own token settings (with typed-in colours listed, commented out, for a person to name), a words file with suggested keys (`<screen>.<first words>`), block cards for the shared library's exports, a draft contract, and `TODO.md` and `todo.json`.
- **Block cards are matched against the shared list** with `find`: *matched* (the name or an alias is the same; no card is written), *probable* (a close name or alias; a card is written that says what it looks like), or *new*.
- **The to-do list is the check's refusals, grouped by code, most findings first.** The count for an item is the findings in the area the refusal guards (brands guard typed-in colours, words guard typed-in words, the contract guards hand-written calls). Each item lists up to five real findings.
- **`fix` is a dry run unless `--write` is given.** It prints a diff. A codemod changes a line only when the answer is exact; otherwise the finding is left alone, the reason is printed, and it stays in the report for the AI loop or a person:
  - A colour becomes `var(--setting)` only when exactly one setting has that colour (hex compared case and length insensitively), the line is not a line that sets a setting, and the colour is a CSS value or the whole quoted value of a property in TSX. A colour inside a class string is left alone.
  - Typed-in words become a word call only when exactly one key in the words file has exactly those words, and they stand alone (a whole text line, `>words<`, or a whole text attribute). Words the scan cut short are left alone. The project says which function reads words (`--word-call`); with none, words are not touched.
  - A raw `<button>` or `<input>` becomes the project's shared tag only when every attribute is on a short list the shared tag takes with the same meaning, and the element holds nothing but plain content. Only the tag name changes. A `className`, `style`, spread or ref means the answer is not exact. The tags, and where to import them from, are given by the person (`--button`, `--text-field`); with none, controls are not touched.
- **A re-scan confirms the result.** `fix` can write the keys it expects to clear. `verify` reads two scans and exits 1 if any of those keys is still there. This uses the stable finding keys from the ratchet (#10).
- **Each codemod has a fixture: input, expected output, and near-misses that must stay untouched.**

## Consequences

- The scanner stays a pure measure. Adoption help lives in a package a team installs on purpose.
- The draft is a start, not a finished definition. It will fail the check, and the to-do list says how.
- Because the scan's text for typed-in words is cut at about 60 characters, long words are left out of the draft and the codemods. A later, additive field in `findings.json` (`value`, with no change of `formatVersion`) would lift this.
- Codemods never guess, so they clear fewer findings than an AI tool would. That is the point: what is left is the work that needs judgement.
- The package reads TSX and CSS only at first.

## Open for the maintainer

- Whether the package is published to npm like the scanner. For now it runs under Bun in this repository, because it uses the check and the definition reader.
