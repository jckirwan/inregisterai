# 0066. Three levels: atoms, blocks and pages

**Status:** Accepted, 2026-12-21, with the merge of #281. Decided by the maintainer in discussion; built in #286. Replaces the levels of [0010](0010-atomic-levels-and-one-list.md) (its first decision line: atoms, then molecules and organisms, then pages) and the words "molecule, organism" in [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0062](0062-the-product-ships-atoms-and-recipes.md): where they say "every molecule, organism and page is a composition", read "every block and page". Renames the stylesheet that [0051](0051-several-parts-on-one-page.md) calls `web/blocks.css`. The rest of each stands.
**Box:** Components: atoms, the block registry, the page registry; the release (its stylesheet)

## Context

Since 0053 only atoms are coded, and since 0062 every composition is a recipe. The five levels of 0010 (atom, molecule, organism, template, page) no longer match anything the product does differently:

- **Molecule and organism** are both compositions of atoms with behaviours. Nothing in the check, the drawer or the release treated them apart, except the rule that a block may only hold smaller ones (IR103). That rule made people guess a size, and pushed a block up a level just to hold another.
- **Template** was used twice, both for the frame a page sits in (`page-shell`, `demo-shell`). Each is a composition with a slot that a page fills. Nothing about it needs its own level.
- The folder `definition/blocks/` holds only atoms. Its name says the opposite of what it holds.
- The release's stylesheet `web/blocks.css` is the atoms' stylesheet: blocks and pages have no code and no CSS of their own.

## Decision

- **Three levels: atom, block and page.**
  - An **atom** is coded and holds nothing (IR104).
  - A **block** is a composition of atoms and other blocks, from two atoms to a whole section of a screen, or the frame a page sits in. It has no code.
  - A **page** is a composition with a route (0053, answer 8). Nothing holds a page.
- **What may hold what (IR103):** a block and a page may use atoms and blocks. Nothing may use a page.
- **A block may not hold itself (IR178),** straight or through other blocks. The old levels stopped a loop by accident; this rule stops it on purpose.
- **No umbrella word.** Where the words mean an atom, say atom. Where they mean both, say "atoms and blocks", or "every `ir-` element". "Part" stays the part of [0051](0051-several-parts-on-one-page.md).
- **The template level is removed.** `page-shell` becomes a recipe, `recipes/page-shell/`, a block with a `main` slot that the sample site registers. `demo-shell` stays in the sample's `compositions/`, as a block. A frame is a block, not a page, because a page has a route and a frame has none.
- **The atoms folder is `definition/atoms/`,** and a release's library holds `library/atoms/`.
- **The atoms' stylesheet is `web/ir-atoms.css`,** with the product's prefix, as its classes and elements carry it ([0045](0045-block-utilities-carry-the-ir-prefix.md)). The package exports it as `./ir-atoms.css`. The release names it in one constant, so the name is set in one place.

### For one release, the old names still work

- A card that says `molecule`, `organism` or `template` is read as a block. The check warns (IR177) and says to write `"level": "block"`.
- A definition with a `blocks/` folder has it read as before. The check warns (IR177) and says to rename it to `atoms/`. A release library with `library/blocks/` is read as before.
- The release still writes `web/blocks.css`, the same bytes, and the package still exports `./blocks.css`, so a site that loads it keeps working.
- The next release refuses the old level names and the old folder (IR177 becomes an error), and drops `web/blocks.css`.

## Consequences

- An AI tool no longer guesses a size. It asks one question: is this coded (an atom) or composed (a block)?
- A block may hold another block of any size, so a composition is never pushed up a level to hold one.
- `find` and the reference list atoms, blocks and pages. The sample's atoms page says "Blocks" where it said "Molecules" and "Organisms".
- The drift scanner reads a company's own component list, where any level word is the company's own. It now labels the composites it finds as `block`, and ranks a block with the old words when it picks the closest one.
- The coded atoms' source folder, `packages/web/src/blocks/`, the package export `./blocks/*` and the call `installBlocksStylesheet` keep their names: a site imports them by those names, and a rename would break it with nothing to gain in this release.
