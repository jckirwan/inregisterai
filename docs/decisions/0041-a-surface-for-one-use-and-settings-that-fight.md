# 0041. A surface for one use names a brand surface, and two settings that fight are refused

**Status:** Accepted, 2026-12-13, with the merge of #136. Asked for in issues #130 and #131. Extended by [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) (an inverse panel keeps four brand colours of its own).
**Box:** UI config and brand: base UI config (the surface, blur and panel height scales); Components: atoms (`image`, `rich-text`, `scroll-box`), the block registry (`dialog`, `drawer`, `tabs`, `lightbox`) and the check's block rules

Extends [0024](0024-per-use-looks-are-named-steps.md). Nothing in it is replaced.

## Context

Rebuilding a real content-driven site to the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)), with one brand and steps only, found looks that one use of a block could not draw: a light drawer on a dark page, a backing behind a dark logo on a dark card, a blur behind a dialog, a dialog most of the screen tall, a title in the code face and in capitals, tabs that stay on one line on a phone, and a fade above the end of a scrolling area. It also found a bug: a lazy picture in a hidden tab panel never loads, so anything that waits for every picture waits for ever.

The maintainer's principle for this work: deterministic enough that drift cannot happen, and flexible at the configuration and atom level, so the right way is the easiest path. Every new look is a setting or a named step from a scale, checked. A surface for one use names one of the brand's surfaces, never a colour. Left out, every new setting draws today's look exactly. Two settings that would fight on one use are refused by the check.

The hard one is a surface. A colour typed into one drawer would skip every readability floor. A brand made only for that drawer is a stylesheet per part ([#121](https://github.com/jckirwan/inregisterai/issues/121)).

## Decision

- **A surface is a step of the `surface` scale: `page`, `raised`, `overlay` or `inverse`.** The first three are the brand's own surfaces, and the floors already hold every word the brand draws on them. `inverse` is the page's text colour, with the page's surface colour as its words: the one pair every brand is held to (4.5). A block on `inverse` points every colour inside it at one of those two, the way the sample's `band` block already does, so fields, ticks, badges and links stay readable with no new brand settings. The scale's floors say so, and the check refuses a step a floor does not hold (IR511).
- **Who takes it.** A drawer takes `surface`. A picture takes `backing` (the `image` block, the `lightbox`, and `picturebacking` on rich text), with `padding` from the space scale, so a dark logo sits on `inverse` with room round it. A scroll box takes `fade`, the surface it sits on, for a fade above its end.
- **A blur behind a dialog is a step of the `blur` scale** (`none`, `soft`, `strong`), each a brand setting with shared defaults. It is off for a person who asks for fewer see-through effects. The setting is `backdropblur`, because `blur` is already a method of every element.
- **A dialog's height is a step of the `panelheight` scale** (`fit`, `half`, `tall`, `full`). It is never taller than the screen less the room round it.
- **A title's look is the heading's own settings, passed on.** A dialog and a drawer take `titlesize`, `titleface`, `titlecase` and `titletracking`, and hand them to their heading. Tabs take `face`, `case` and `tracking`, and `overflow: wrap | scroll`.
- **Two settings that fight are a `together` rule on the card.** The card says so in `together`, the one mechanism of [0039](0039-settings-that-go-together-and-a-button-size-of-words.md): `{ "if": { "width": "full" }, "refuses": "height", "why": "..." }`, with one plain sentence of why. The check refuses a use that gives both (IR136). A bound value is not judged, because it could be anything. The first here is a dialog's `width: full` with a `height` step.
- **A picture out of sight holds its address.** A tab panel that is hidden, and a lightbox's full view while it is shut, keep each picture's address in `data-ir-src` until they are shown. A picture with no address is complete at once, so nothing waits on it, and it loads when it is shown. A picture once shown is never held again.
- **A picture that opens full size is a molecule, `lightbox`.** An atom may not be made from other blocks, and the full view needs a button and a dialog. It is made from `image`, `icon-button` and `close-button`, on the browser's `<dialog>`: focus goes in, Escape, the close button or a press outside close it, and focus goes back to the button on the picture. It takes the image's settings, and a picture from content under 0031 (IR825 to IR828 hold for it too).

## Options weighed for the surface

- **A colour setting on the drawer.** Refused by 0024: the check cannot judge it, and it does not follow a brand swap.
- **A new set of inverse settings in every brand** (an inverse surface, words, muted words, action colour and edge). The most freedom, but a dozen new settings in every brand, each with floors, for a look the existing pair already gives. It may come later, by its own record, if a design needs an inverse whose colours are not the page's own two.
- **A brand per panel, through `brand-section`.** Refused: that is the stylesheet per part that #121 is about.
- **Steps naming the brand's own surfaces, with `inverse` as the swap (chosen).** Nothing new for a brand to set, every floor already holds, and a light panel on a dark page is one word.

## Consequences

- One use can now draw each look in #130 and #131 with steps only, and the check still reads every one.
- `inverse` is only the page's own two colours. A design whose light panel is not the page's text colour needs a new step, and so new brand settings with floors, by a record.
- `together` is open to every card. Other pairs that fight, such as `clamp` with `truncate` on text, can be named on their cards later.
- `zoom-in` joins the icons the blocks draw for themselves, so every icon set must have it (IR805).
- The `band` block in `registered/` keeps its own list of swaps. It may move onto the product's list later.
