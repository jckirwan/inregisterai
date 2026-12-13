# 0049. Type steps per screen, and a page backdrop apart from the frame

**Status:** Proposed, 2026-12-14. Asked for in issues #145 and #146; the maintainer accepts or changes this record.
**Box:** UI config and brand: base UI config (the size and leading scales, the page backdrop, the grain, the selection colours); Components: atoms (text, heading, dialog, drawer), the page drawer (the page frame)

Extends [0040](0040-layout-steps-per-screen-and-motion-on-view.md). Changes one line of [0042](0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md): a page set to `plain` may now have glows. Nothing else in either is replaced. Keeps [0030](0030-brands-set-their-own-type-sizes.md) as it is.

## Context

Two rebuilds of a real content-driven site under the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)) found these gaps.

- Card titles were 18px on a phone and 20px wider, and a dialog title 24px on a phone and 30px wider. Space takes a step per screen (0040); `size` and `leading` took one step only. Both runs wrote fluid `clamp()` sizes into the brand to get close. That is a curve, not the site's jump at a breakpoint, and line height could not follow at all.
- The page backdrop was drawn only by the `full` frame, which also padded the page by space step 5, a step other blocks share. A page set to `plain` had no glows, so a page for a missing address either lost its glows or took padding it did not have.
- There was no grain over the backdrop, the frame did not paint the document behind the page, and there were no selection colours. Each run wrote site CSS for them.

## Decision

- **Size and leading take a step per screen.** On `text` and `heading`, `size` and `leading` are `scale:size per screen` and `scale:leading per screen`. `dialog` and `drawer` hand `titlesize` and a new `titleleading` to their heading, both per screen. A page writes `"size": "small lg:body"`, as it writes space. The brand stylesheet writes the classes, as 0040 does for space.
- **The floors hold at every screen size.** A step reads the same brand setting at every screen size, so the floors on that setting (IR512, IR505) hold wherever it is drawn. Nothing about a brand's values changes with the screen, so no new rule is needed. A heading that reaches `display` at any screen size breaks its words there, as a display heading does now.
- **The backdrop is apart from the frame.** A page may say `"backdrop": true` or `false`. Left out, it follows the frame: a `full` page has it, a `plain` page does not. A page with its backdrop is drawn on the surface with its glows and grain, but takes no padding and no least height unless it is `full`.
- **The frame's padding is a brand setting,** `--page-padding`, space step 5 by default, so a page's edge can be matched without moving a step other blocks share.
- **A grain over the backdrop.** `--page-grain` (a number from 0 to 1, 0 is none, the default), `--page-grain-color` (one colour, the text colour by default) and `--page-grain-size` (one length). The product draws the noise as a mask from a picture in its own stylesheet, with no script and nothing fetched; the brand says only its colour, strength and tile size. The check refuses a strength, colour or tile it cannot read (IR518), and measures every floor on the page where the grain is strongest, on the bare page and on the glows (IR505). It is not drawn in print, in forced colours, or for a person who asked for less data.
- **The canvas.** A page that draws its frame or its backdrop paints the document behind it in its surface, in the brand the page is drawn in. The rule is not important, so a site's own rule for its document still wins.
- **Selection colours.** `--selection-surface` and `--selection-text`, the highlight's pair by default, with a floor of 4.5 between them. Every drawn page uses them.

## Options weighed

- **Fluid sizes only** (`clamp()` in the brand). Rejected: a site that jumps at a breakpoint cannot be matched, and line height cannot follow.
- **Size settings per screen in the brand** (`--text-title-lg`). Rejected: five times the settings in every brand, and each needs its own floor. A step per screen keeps the floors on the settings that exist.
- **A third frame, such as `backdrop`.** Rejected: a frame and a backdrop are two separate choices, and a third frame would still need a fourth for a full page with no glows.
- **A grain as a brand value** (a picture address or a gradient). Rejected: a brand value may not fetch or draw a picture (IR514), and a picture a brand chose could carry script or reach outside. The product owns the picture; the brand owns its strength.
- **Selection colours with no floor.** Rejected: selected words are words, and must stay readable.

## Consequences

- Every default draws what it drew before, except that a framed page now paints the document behind it, and selected words take the highlight's colours.
- The brand stylesheet grows by one class per size and leading step per screen size, about 55 short rules.
- A page with its backdrop is now `position: relative` and its own stacking layer, so the grain can sit under its words. A block placed with `position: absolute` inside such a page is placed against the page, which starts at the top of the screen.
- The canvas reads the brand of the page from a brand set on the document or on a section around the page. Where brands are nested one in another, it takes the last brand in the list that the page sits inside.
- Phones get the new settings as values. A grain, a canvas and selection colours are web looks; a phone target may leave them out.
