# 0050. Capture names steps by size, keeps the space steps, and leads with a summary and a section map

**Status:** Proposed, 2026-12-14. Built for issue [#148](https://github.com/jckirwan/inregisterai/issues/148); the maintainer accepts or changes this record.
**Box:** Migrate (`migrate capture`), outside the three layers by design ([0026](0026-migration-is-a-separate-tool-built-on-the-scan.md), [0037](0037-capture-reads-the-rendered-site.md))

## Context

[0037](0037-capture-reads-the-rendered-site.md) has capture turn each value with no setting into a step, named with the next free name beside its nearest step, and added only at the top of a scale whose steps must grow. It numbered a site's space lengths as steps 1 to 8. It wrote everything into one `capture.md`.

A rebuild from a capture on a real site showed what that costs ([#148](https://github.com/jckirwan/inregisterai/issues/148)):

- Radius steps came out as `none-2`, `none-3`, `none-4` for 6px, 12px and 8px. The names said nothing about size, were out of order, and read as "no radius".
- Blocks take their own room from the space steps. Renumbering them made a 38px pill 54px tall, and the whole scale was redone by hand.
- A hairline shadow became a glow step no part of the page drew.
- The case, spacing and size of every button came from the most frequent button, a small text button.
- `capture.md` was 260 lines with no plan for which block draws which section. The run that read it cost about 30% more than one that did not.

Since then, [0042](0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md) lets a site place its own step in the middle of a scale with `after`.

## Decision

- **A new step is named and placed by its size.** It goes straight after the step just under it, with `after`, and is named for it: `body-plus`, then `body-plus-2` for the next size up. Over a step of nothing (radius `none`, space `0`) it is named for the step above, `card-minus`, then `card-minus-2`, and still placed after the step of nothing. On a scale of numbers, a value above the top step takes the next number. So the order of a scale is the order of size, and the number in a name counts up with the size. This replaces 0037's "next free name beside the nearest step" and "a growing scale takes new steps only at its top".
- **The space steps keep their meaning.** Capture never sets `--space-1` to `--space-8`: they keep the block defaults. A length they hold within the tolerance is that step; any other length is a step of its own between them, such as `3-plus`.
- **No step without a use.** Every step drafted is a value the site uses. A value that cannot be one step is a gap: a shadow with no blur (a hard edge, not a glow), or a radius on some corners only.
- **Every button's words come from the primary buttons**, or else from buttons drawn as controls, never from the most frequent button.
- **`capture.md` is a short summary**, under 40 lines: what was fitted, what was not, how sure capture is of each, and where to go next. Every list is in `details.md`.
- **`section-map.md` is a first plan.** For each section of each route, at the widest width, it suggests blocks from what the section holds (a banner, a row of cards, fields, a dialog), and a composition when a word of the section's heading names it. A block is kept only when `find` on the released list knows it, or the base definition's list with no release. It is a markdown file of suggestions. Nothing in it is a definition, so it never asks the check to pass anything.

## Consequences

- A rebuild reads a short summary and a plan, not a list of values to check and undo.
- A draft's `brands/scales.json` may carry `after`. With no released library, the draft holds the whole scale itself, so each step is written in its place instead.
- Blocks keep their own room in a captured brand. A site whose spacing differs everywhere gets many `-plus` steps; each is named in `details.md` with where it is used.
- A value under the smallest step of a growing scale, with no step to place it after, is still a gap.
- No check code and no change to the three layers.
