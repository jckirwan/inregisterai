# 0070. A variant may be asked for within its set's name; a button's frame and move symbol are not variants

**Status:** Accepted, 2026-12-22, with the merge of #353. Issue #338 and #331. Narrows [0063](0063-a-variant-is-a-named-look-for-one-block.md): how a use names a variant, and when two sets clash. The guard of 0063 and the rest of it hold
**Box:** Components: variants, the button atom; the block registry; the check (IR174)

## Context

[0063](0063-a-variant-is-a-named-look-for-one-block.md) gave each block one list of variant names. The shadcn/ui button set holds `default` and `link`, and the MUI set holds `text`. A third library's set with the same natural names is refused, so whoever registered first keeps them.

Separately, [#309](https://github.com/jckirwan/inregisterai/issues/309) added `iconframe` and `move` to the button atom, and #331 asks whether they should be a variant set instead.

## Decision

### Names within a set

- A variant set may say `"as": "<name>"`, a plain lower-case name. Its looks are then picked as `"<name>.<variant>"`, such as `"antd.default"`, and by no other name.
- A set with no `as` gives bare names, as before. Bare names are for a site's own looks.
- Every set the product ships for a library says `as`: `shadcn` or `mui`. So no library holds a bare name, and a test keeps it so.
- IR174 still refuses two sets that give one block the same full name. Two sets with different `as` names may both give `default`.
- What a use picks never depends on which other sets are registered. Adding a set changes no page that is already there.

### The button keeps `iconframe` and `move`

They stay on the atom's card, and no set replaces them.

- A variant sets looks only: a step of a brand scale, or a flag that changes only how a block is drawn (0063). `iconframe` takes no scale. It hides the words, makes the label the button's name, and draws nothing at all without one. `move` picks the symbol, and it is what the `reorder` behaviour listens for, so it changes what the button does.
- A set could not draw the same frame without new settings on the atom: a least width of the tap size, and the wash of its own colour under a bare symbol. That is more settings than it takes away.
- No control is added. Both are the one button the atom already keeps ([0068](0068-no-atom-draws-a-control-it-does-not-keep.md)), and the `close-button` and `icon-button` recipes stay as they are.

## Rejected

- **A bare name while only one set gives it.** Registering a second set would then break, or quietly change, pages that already work.
- **The set card's own name as the prefix.** `antd-button-variants.default` says the block twice, and renaming a card would break every use.
- **A new setting beside `variant`, such as `variantset`.** Two settings to say one thing, and every place that reads a variant would read both.

## Consequences

- A use of a shipped look changes: `secondary` is `shadcn.secondary`, `outlined` is `mui.outlined`. `migrate upgrade` rewrites them. A use it cannot rewrite, such as a variant bound to content, it lists. Until then the check refuses the old name (IR105) and lists the names there are.
- A copy of an old set already registered over MCP has no `as`, so it keeps its bare names and the pages that use them.
- The check cannot know whose looks a set holds, so it does not make a company's set say `as`.
