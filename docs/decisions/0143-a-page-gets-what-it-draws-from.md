# 0143. A page gets what it draws from, not what a card says for its readers

**Status:** Accepted, 2026-12-28, with the merge of the pull request for #405. It settles what [0124](0124-a-site-follows-an-index-and-fetches-what-changed.md) left open, the card text for people and tools, and takes that step out of [0089](0089-a-site-may-be-fixed-at-build-time.md), since every site now has it
**Box:** Components: block registry and page registry (what a site is handed from them). State: WebSocket

## Context

A card does two jobs. It tells a page what to draw. It also tells people and AI tools what a block is for: its purpose, its other names, how it differs from its neighbours, what each setting means. Helpers and formatters carry worked cases for the check.

A site carried all of it, in `web/definition.json`, and so did every live key. A page reads none of it. On a small site with one page and three recipes the file was 77 KB, gzipped, and four fifths of that was text no visitor could see. The only way to leave it out was `fixedAtBuild`, which also stops a site following its registry.

## Decision

- **What a page is handed holds only what a page reads.** `webBundle` leaves out what a card says for its readers: `purpose`, `aliases`, `distinctFrom`, `together`, `drag`, `alsoMakes`, `madeFrom`, `builtOn`, `remakes`, `targets`, the descriptions inside the shapes of its settings, events and local values, and the `purpose` of each word and local value. What a local value starts with is data, and stays whole. Behaviours keep their kind and what they read. Helpers keep their shapes, and the steps of a site's own. Formatters keep their kind and settings.
- **No card is left out.** Every atom, block and page a site has is still there by name, so the next live change may use any of them.
- **It is one function, for a build and for the registry.** Both cut the same pieces and name the same hashes, so a site still fetches only what changed. A change to a card's text changes no hash, and reaches no visitor.
- **The text stays where it is read.** The definition has every word, and the check, the door, `find`, `get` and the reference read it there, as before. The shared list has what it had: names, purposes and other names.
- **The contract is not part of this.** Its calls, actions and state still say what they are for.
- **A site fixed at build time** still leaves out the cards and rules its pages do not reach. It keeps a site's own helpers, which are steps and not code ([0084](0084-a-sites-own-helper-is-steps-not-code.md)). It used to lose them.

## Turned down

- **Leave out the text in the build alone, and mark the pieces as cut.** Then a site and its registry hold two forms of one piece, and each reader must know which it has.
- **Leave out the atoms a site's pages do not use, and fetch them when a live change needs one.** It saves about 7 KB more, and makes some changes wait for a second fetch.
- **Send the text on its own live key.** Nothing on a page asks for it. The tools that do ask read the registry over MCP and HTTP.

## Consequences

- An atom's `props` stay out as well, from release 0.24.0. The atom's own code reads its settings, and the check holds each use to the card. A composition's `props` stay in: a site may hand one its values, and they are held to their shapes.
- `web/definition.json`, the `definition` key and the `def:` pieces are smaller. `purpose` and the rest are no longer in them, so code that read a card's `purpose` or other names from there reads the shared list. The rest is in the definition and in `get`.
- A site built with an earlier release finds the hash of each piece that held such text changed. It fetches those pieces once, keeps them, and is in step again. It draws the same. The other way round, a new build that follows a registry on an earlier release, is the same.
- A test holds a small site's `web/definition.json` to a budget.
