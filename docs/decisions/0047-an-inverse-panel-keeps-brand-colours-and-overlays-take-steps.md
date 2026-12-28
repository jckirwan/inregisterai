# 0047. An inverse panel keeps a few brand colours of its own, and dialogs, drawers and tabs take their looks as steps

**Status:** Accepted, 2026-12-14, with the merge of #154. Asked for in issues [#142](https://github.com/jckirwan/inregisterai/issues/142), [#143](https://github.com/jckirwan/inregisterai/issues/143) and [#144](https://github.com/jckirwan/inregisterai/issues/144).
**Box:** UI config and brand: base UI config (optional brand settings, floors, scales); Components: atoms (`list`), the block registry (`dialog`, `drawer`, `tabs`)

**Partly replaced:** [0091](0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md) replaces what this record says about success and warning words inside a panel. [0146](0146-what-inverse-looks-like-is-the-brands-choice.md) replaces what it says about the panel's words: they are `--inverse-text`, which is the page's surface colour until a brand sets it, and the floors are measured against that.

Extends [0041](0041-a-surface-for-one-use-and-settings-that-fight.md), which said that `inverse` is only the page's own two colours, and that a light panel whose colours are not the page's own needs new brand settings with floors, by a record. This is that record. It keeps [0024](0024-per-use-looks-are-named-steps.md): every new look on one use is a step of a scale or a fixed list.

## Context

A real content-driven site was rebuilt twice with only blocks. Three overlays could not be drawn.

- **A drawer on an inverse surface.** Under 0041 every colour inside an inverse panel is pointed at one of the page's two colours. So a coloured name, coloured rules and job titles all turned into the panel's words, an accent divider was drawn in the words' colour, and every card on the panel was the panel's colour. One run used data colours for rules because the panel leaves those alone, which is a workaround. The panel itself could only be the page's text colour, not a grey of the brand's.
- **A dialog.** Its padding, corners and edge were fixed. The fade at the end of the scrolling part showed only above a footer. The whole dialog scrolled as one, where the site kept the title and its links still and scrolled only the body. And it reopened on the tab chosen last.
- **Tabs.** The number on numbered tabs could not take a colour, the room between and inside tabs could not change, so three tabs wrapped on a phone, and the tabs' words had no size of their own.

## Decision

### An inverse panel keeps four brand colours of its own

- **Four optional brand settings**, each with a default that draws exactly what 0041 drew:
  - `--inverse-panel`, the panel's fill. Default: the page's text colour.
  - `--inverse-accent`, the accent inside the panel. Default: the page's surface colour, the panel's words.
  - `--inverse-raised`, a card's fill inside the panel. Default: `--inverse-panel`.
  - `--inverse-line`, edges and rules between parts inside the panel. Default: the page's muted colour.
- **Each colour that carries words has a floor**, in `floors.json`, checked in every brand (IR505): the panel against the page's surface colour (its words), the accent against the panel, and the page's surface colour against a card on the panel. All 4.5. The edge has none, as the page's own line has none.
- **The `inverse` step of the surface scale reads `--inverse-panel`.** So a picture's `backing: inverse` follows the same panel, and the scale's own floor holds it.
- **Inside the panel, only these four change.** Words, muted words, actions, buttons, fields, badges and ticks are still pointed at the panel's two colours, as 0041 said. Data colours are still left alone, as before.

### Dialog and drawer

- **Padding is a step of the space scale, or one per screen** (`padding`). On a dialog each part takes the step round the edge and the brand's third space where two parts meet.
- **Corners are a step of the radius scale** (`round`). On a drawer only the corners that face the page are rounded, so the edge against the screen stays straight (`--ir-corner`, a new key of the radius scale). A full width refuses `round`, as a `together` rule (0039).
- **A dialog's edge is a fixed list** (`edge`: `card`, `line`, `strong`, `none`), each read from the brand: the card's edge, the line colour, the strong line colour, or none.
- **The fade at the end of the scrolling part is a brand setting**, `--dialog-fade`, a length (default the fourth space step, as before; `0px` turns it off). It is drawn at the end of whatever scrolls, with a footer or without one. It goes once the part is scrolled to its end, so it never covers words that cannot be scrolled to, and it is not drawn in forced colours.
- **What scrolls is a fixed list** (`scrolling`: `dialog` or `body`). With `body`, the top and the footer stay still, and the body is a region named by the title that a person reaches with the Tab key.
- **A dialog has a `head` slot**, for blocks that stay under the title, such as a row of links.
- **`resettabs`** sends every set of tabs inside back to its first tab each time the dialog opens. The dialog asks each row of tabs with an `ir-first` event, so it is not made from tabs.
- **A title takes a tone** (`titletone`), handed to the heading like the other title settings. **A drawer's title may have an icon beside it** (`titleicon`), from the brand's set, drawn as decoration in the title's tone (0015, 0020).
- **Title size and line height per screen are left to [#145](https://github.com/jckirwan/inregisterai/issues/145)**, which makes `size` and `leading` take a step per screen on text, headings and these title settings.

### Tabs and lists

- **Tabs take `size`** (a step of the size scale, handed to each tab's button), **`gap`**, **`tabpadding`** and **`numbergap`** (each a step of the space scale, or one per screen), and **`numbertone`** (a step of the tone scale). `numbertone` and `numbergap` need `labels: numbered`, as `together` rules.
- **A list takes `separatortone`**, a step of the tone scale for the separator of an inline list. It needs the `separator` word.
- **New scale keys, not new scales.** `tabpadding` and `numbergap` join the space scale, `numbertone` and `separatortone` the tone scale, `corner` the radius scale. Each sets a variable the block reads, so a customer's own step works the same way.
- **A tone on one part is a tone.** IR513 now looks at every setting that takes the tone scale, not only `tone`, so a data colour that is not readable as words is refused as a number's or a separator's colour too.

## Options weighed

- **A whole new set of inverse settings** (surface, words, muted words, action, edge, and more). The most freedom, but a dozen settings with floors in every brand. The four here are the ones the site needed, and each one's default keeps today's look.
- **Keep every tone that passes on the panel, worked out per brand.** No new settings, but a colour would come and go between brands for reasons a designer cannot see, and the accent on the panel would rarely be the one the design asked for.
- **A brand per panel, through `brand-section`.** Refused again, as in 0041: that is a stylesheet per part (#121).
- **A fade step on each dialog.** The site's fade was the same everywhere, so one brand setting is enough, and a page cannot draw a fade that fights the brand.

## Consequences

- A brand that sets none of the four inverse settings draws exactly what it drew before. Brand `a` of the sample sets all four, so the gate draws a teal accent, a raised card and an edge on its dark panel.
- Data colours inside an inverse panel are still not measured against the panel. A check that knows which blocks sit in an inverse panel would be a later change.
- A dialog's default fade now also shows with no footer, and hides at the end. Its look is the same strip as before.
- The block reference lists every new setting and rule; the check needs no new code.
