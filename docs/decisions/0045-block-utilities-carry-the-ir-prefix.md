# 0045. The blocks' utilities carry the prefix `ir:`, so a site's own tools make no rule for them

**Status:** Accepted, 2026-12-13, with the merge of #136.
**Box:** Components: atoms, block registry (the blocks' stylesheet, `web/blocks.css`)

Adds to [0016](0016-html-first-and-agnostic.md) and to the stylesheet work of issue [#78](https://github.com/jckirwan/inregisterai/issues/78). Issue [#135](https://github.com/jckirwan/inregisterai/issues/135).

## Context

Under #78 the blocks' stylesheet was kept to the blocks: every rule sits inside one rule for the blocks' own elements, in the `inregister` cascade layer, with its declarations important. That was enough to keep the blocks' CSS off a site's elements, and a site's CSS off the blocks, so no literal class prefix was needed and the blocks kept Tailwind's own names (`flex`, `grid-cols-1`).

A site found a case that scoping cannot cover. Its Tailwind 3 content globs covered the generated `web/blocks.js`, so Tailwind read the blocks' code, found the names the blocks write (`grid-cols-1`, `md:grid-cols-[...]`), and made rules of its own for them. Those rules are the site's, in no layer and with the site's own breakpoints, and they match the blocks' own elements, because the blocks carry those names. A rule in no layer beats every layered rule unless the layered one is important, and a few of the blocks' declarations are not important, on purpose: a block's code or animation sets them on an element (`grid-template-columns`, `width`, `transform`, `opacity` and the others in `packages/generate/src/layer.ts`). So the site's `.grid-cols-1` beat the blocks' columns, and they stacked at every width.

The problem is not that two stylesheets match each other's elements. It is that the host makes rules for the blocks' own names. Making every declaration important cannot cover it: an important rule beats a block's own animation and the style its code sets, and a host's utility of the same name may set a property the block does not set at all (Tailwind 3's `container` sets a width at each breakpoint, and its `outline-none` sets an offset).

## Decision

1. **Every utility a block writes has `ir:` in front**: `ir:flex`, `ir:md:grid-cols-2`, `ir:hover:underline`, `ir:gap-ir-4`, `ir:ir-title-fill`. The stylesheet imports Tailwind with `prefix(ir)`, which is Tailwind v4's own way to do this, and the release builds `blocks.css` the same way. Tailwind's theme names in the blocks' stylesheet become `--ir-...` too.
2. **Every other class a block carries starts with `ir-`**: the brand stylesheet's step classes (`ir-gap-4`, `ir-size-lede`) and the few plain classes of the blocks' stylesheet (`ir-quiet`, `ir-case-upper`). No stock utility framework has a name that starts with `ir-` or a variant called `ir`. A step given per screen (0040) is written `ir:md:ir-padding-6`, so the brand stylesheet's class for it carries `ir:` too, and a rule the brand stylesheet writes for a utility (the button states, 0042) matches it with and without `ir:`.
3. **This is the one literal prefix.** Scoping (#78) still does the rest: it keeps the blocks' rules off a site's elements. The prefix only makes sure a site's own tools find nothing in the blocks' code that they would make a rule for.
4. **A site's own coded blocks write the names without `ir:`.** The preset (`web/tailwind.css`) has no prefix, because the site's own Tailwind builds those classes and there is no second Tailwind to meet. A block registered through the registry (`registerFrom`) is built with the product's stylesheet, so it writes `ir:` like the product's blocks.
5. **It is proved two ways.** `bun test` has a stock Tailwind 3 and a stock Tailwind 4 read the blocks' code and `blocks.css`, and holds that neither makes a rule for any class name the blocks or the brand stylesheet use (`packages/release/test/host-utilities.test.ts`). `bun run frameworks` has its Tailwind hosts read the blocks' bundled code, with breakpoints of their own, and fails on any class a block puts on an element that does not start with `ir:` or `ir-`.

## Consequences

- A site may point its content globs anywhere, the blocks' files included, and the blocks look the same. The host's own `md:`, spacing and theme never reach them.
- Class lists in a block are longer and read `ir:` at the start of each utility. The add-a-block skill and the blocks guide say so.
- A block that builds a utility's name at run time (`ir-clamp-${lines}`) would hide it from Tailwind's scan as before; such names are written out whole.
- A company block registered through the door that writes a utility without `ir:` gets no rule for it from the registry's stylesheet. Nothing in the check refuses it yet; a check rule for it is a later change.
