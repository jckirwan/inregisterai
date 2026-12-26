---
name: add-an-atom
description: 'Add an atom to InRegisterAi the right way: find first, prefer a block (a composition, as a recipe) when atoms already do the job, then write the card and the code, hold it to the rules, and prove it with the check, the tests and the WCAG 2.2 AA gate. Use whenever a new atom, or a new prop on an atom, is being added.'
---

# Add an atom

The components layer, block registry box ([0010](../../../docs/decisions/0010-atomic-levels-and-one-list.md)). The full guide is [docs/blocks-guide.md](../../../docs/blocks-guide.md); this is the order to do it in.

## 0. Is it needed?

- `bun run find <words>`. If something does the job, use it. Its other names are searched too.
- Check [the left-out list](../../../docs/reference/left-out.md). If the name is there, read why before going on.
- Name the box and the level (atom, block or page, [0066](../../../docs/decisions/0066-atoms-blocks-and-pages.md)) in the issue.
- Could it be a block, a composition of existing atoms and blocks, instead of code? Prefer that, as a recipe ([0062](../../../docs/decisions/0062-the-product-ships-atoms-and-recipes.md)): see "A composition or a page" in the guide. Only atoms are coded.

## 1. The card

`definition/atoms/<name>.json` for the product's own atoms (a company's own go in a folder named in `inregister.json`). It says the level, `purpose`, `aliases`, `props`, `text` slots and `control`, the one element the atom makes once and keeps. Copy a close neighbour, for example `definition/atoms/icon-button.json`.

## 2. The code

`packages/web/src/blocks/<name>.ts`, a custom element over `IrBlock` from `base.ts`, with `reflect(...)` at the end. Copy a close neighbour, for example `icon.ts`.

## 3. The rules (the check enforces most of them)

1. Every value is a brand setting, through the `ir-` utility classes. Write `ir:` before every utility (`ir:flex`, `ir:gap-ir-4`, `ir:md:grid-cols-2`), so a site's own Tailwind makes no rule for it ([0045](../../../docs/decisions/0045-block-utilities-carry-the-ir-prefix.md)). A missing one is a new setting, not a value. The check catches a typed-in colour (IR709); sizes, radii, shadows and timing are on you and the reviewer.
2. No words in the block. Words arrive by attribute; a word a screen reader needs is a required text slot (IR203). Use `textContent`.
3. Use atoms, never hand-roll a button, link, field or heading (IR706).
4. No markup and no looks written as text, such as `innerHTML` or `cssText` (IR707, IR718). A site's own atom may not make a control a product atom already makes (IR719), and only atoms are coded (IR720, [0128](../../../docs/decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md)). The code makes no `ir-` element, not another atom and not another of itself: no `createElement('ir-button')`, no `new IrButton()`, no markup (IR721). Something that joins atoms is a composition that places them.
5. `observedAttributes` is exactly the card's settings and words.
6. Logical properties only (`start`, `end`), so right to left works.
7. Icons are drawn by name through `drawIcon`, from the brand's set; never a path or a list in the block ([0015](../../../docs/decisions/0015-agnostic-icon-atom.md)).
8. Two settings that fight, or one that does nothing without another, go in the card's `together`, each rule with a `why`, so the check refuses the use (IR136, [0039](../../../docs/decisions/0039-settings-that-go-together-and-a-button-size-of-words.md)). It is the only place such a rule goes.

## 4. Prove it

```sh
bun run format definition
bun run check          # Check passed: 0 errors, 0 warnings.
bun run generate
bun test               # blocks.test.ts checks code exists and attributes match
bun run docs           # the block reference must list it
bun run typecheck
bun run a11y           # WCAG 2.2 AA gate passed: 0 failures
```

Put it on a page and look at it in all three brands, every language and narrow and wide (`bun run demo:react`). A drawing block needs a DOM test: copy `packages/web/test/more-blocks.test.ts` and `dom/more-blocks.dom.ts`.

Report the real output of each command in the pull request.
