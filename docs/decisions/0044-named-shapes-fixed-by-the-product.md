# 0044. Named shapes are fixed by the product and read as their tree spelled out

**Status:** Accepted, 2026-12-13, with the merge of #136.
**Box:** State: API (the contract layer: maps and calls)

Adds to [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md). Issue [#133](https://github.com/jckirwan/inregisterai/issues/133).

## Context

A map that turns a rich text document into what the `rich-text` block draws had to spell out the whole tree in its `shape`: blocks, parts, headings, list items, pictures. `"object"` allows no fields, so there was no short way to say it. The long tree is easy to get slightly wrong, and every definition that reads content needs the same one.

## Decision

1. **The product keeps a fixed list of named shapes**, in `packages/definition/src/shapes.ts`. It starts with `rich-text` (what the `rich-text` block's `value` takes, content pictures included) and `picture` (a picture from content, under 0031). A definition cannot add a name or change what one means.
2. **A name is shorthand for its tree.** It may be written wherever a short shape goes: a map's `shape`, a call's `returns` or `takes`, a slice's `shape`, a card's settings or content, or one field inside any of them. The loader turns it into the spelled-out tree before anything else reads it. The check, `generate`, the registry's door and the runtime only ever see the tree.
3. **Format writes the name back** only where the tree is exactly a named shape, so reading it again gives the same tree.
4. **A name the product does not have is refused when the definition is read**, with the existing code IR100, and the message lists the names there are. No new check code.

## Consequences

- A map or call that gives rich text says so in one word, and passes or fails every check exactly as the spelled-out tree would, with the same words.
- A name means the same in every definition, release and registry, because no one can change it but the product.
- A new named shape is a product change with a test that it fits the block it is named for. A shape that drifts from its block fails that test.
- A mistake file laid over the sample now reads its calls and maps in the shorthand, and reports a shape it cannot read as IR100, as the loader does.
