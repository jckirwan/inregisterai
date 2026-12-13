# 0032. Print looks are brand settings, and each block says whether it is on paper

**Status:** Accepted, 2026-12-14, by the maintainer.
**Box:** UI config and brand: base UI config, UI config registry; Components: atoms, block registry, page registry (the page drawer)

Issues [#76](https://github.com/jckirwan/inregisterai/issues/76), [#71](https://github.com/jckirwan/inregisterai/issues/71) and [#139](https://github.com/jckirwan/inregisterai/issues/139).

## Context

No block had a print look. A page whose type, colours and punctuation change in print could not be drawn ([#76](https://github.com/jckirwan/inregisterai/issues/76)), which fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)). A site that rebuilt a hand-made full-screen panel as a `drawer` lost the one thing a visitor used it for: it printed as a clean page, with a phone number shown only on paper ([#139](https://github.com/jckirwan/inregisterai/issues/139)). A print look is a new kind of brand setting, so it needed a record before any work started ([0007](0007-brand-is-a-setting.md)).

Typing print styles into a page or a block would bring back the drift 0007 exists to stop.

## The maintainer's answers

The record was Proposed with four open questions. The maintainer answered them on 2026-12-14.

1. **What may be hidden in print: block cards decide, and every use may say.** Print lives at the atom level. Each card says whether its block prints: `"print": "hidden"` or `"prints"`. Controls (buttons, fields, navigation, close buttons and the like) and overlays are hidden in print; content prints. A card that says nothing prints, except a coded block made only from blocks hidden in print, which is hidden too: molecules and organisms inherit from their atoms (a menu made from a button). Every use of any block takes one shared setting, `print`, with three values: `show` prints it even when its card hides it, `hide` keeps it off paper, and `only` shows it on paper and never on screen (a phone number for the printed page). It is checked like any other setting, and `find` and `get` list each block's default. There is no page-level mechanism of its own: "print only" is `print: only` on a use.
2. **Link addresses: every link prints its address after its words**, links within the site too. A product rule, not a brand setting.
3. **No separate print values for phones.** One set, sized for the page. The phone outputs carry no print values.
4. **Print values live in each brand**, as optional `--print-*` settings with product defaults and readability floors like any other brand setting. Not a separate print file.

## Decision

- **Brand print settings hold only values.** `--print-ink`, `--print-muted`, `--print-action` and `--print-line` are the inks; `--print-text-size` is body text on paper; `--print-margin` is the page's margins; `--print-data-<n>` and `--print-data-<n>-text` are the data colours on paper, the screen colours unless the brand says otherwise. Each is optional, in `brands/optional.json`, with a product default.
- **The paper is white**, fixed by the product. On paper, every setting the floors measure is pointed at the paper (a surface) or at one of the inks (words, edges), worked out from the floors, so a floor a customer adds is printed too. A dark brand prints dark on white.
- **The floors hold in print.** Every floor is measured again with the brand's settings as they stand on paper (IR522). Body text on paper may not be under 10.5pt (14px), the screen floor of [0030](0030-brands-set-their-own-type-sizes.md); a margin may not be under 5mm, nor be anything but one to four lengths (IR523).
- **Where it is drawn.** The brand stylesheet carries the print styles after the brands: the print values in each brand's own block inside `@media print`, `@page` margins from the default brand, a rule that hides each block whose card says `hidden` by its element name unless its use says `show` or `only`, and the rules for the three use values. The page drawer writes a use's value as `data-ir-print` on what the use drew, in the browser and on a server alike. A composition has no element of its own, so its card's `hidden` is written on what it drew.
- **A closed overlay can print as the page.** A dialog or drawer whose use says `show` or `only` prints its panel where it sits, as plain page content, whether it is open or not, with its close button hidden like any control. The page marks the rest `print: hide` when the panel should be the whole printed page.
- **Every link prints its address** after its words, as written in the page. A link to a place on the same page (`#...`) does not: it has no address to visit from paper.
- **Nothing is typed into a page.** No print class, style or value is written in a page or a block. Motion stops in print as it always has; no print value sets motion.

## Consequences

- A print look can be matched brand by brand, with no change to pages.
- A site gets print with the brand stylesheet it already loads. A block a customer registers says `print` on its card like the product's own.
- The check reads the print settings and measures their floors. The WCAG gate prints the atoms page in every brand and proves what is hidden, what shows only on paper, the addresses and the contrast on white.
- `@page` is one rule for the whole document, so a page that mixes brands takes the default brand's margins.
- An inverse panel stays inverse on paper, in the print inks, so it is still readable but uses more ink.
- Extends [0007](0007-brand-is-a-setting.md): a brand setting may now have a print value beside its screen value.
