# 0048. Where a link opens, a link with no line, a quiet edge, a short text button, and pictures from a call's answer

**Status:** Accepted, 2026-12-14, with the merge of #154. One line each is changed by [0101](0101-small-display-parts.md) and [0112](0112-an-outside-link-may-leave-out-the-new-window-mark.md).
**Box:** Components: atoms (`link`, `outside-link`, `button`, `close-button`, `tag`, `badge`, `image`), block registry (the check); UI config and brand: base UI config (a quiet edge, a picture height scale); State: API (a picture from a call's answer)

Changes a line each of [0024](0024-per-use-looks-are-named-steps.md) and [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md), and adds to [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md) and [0039](0039-settings-that-go-together-and-a-button-size-of-words.md). Issues [#138](https://github.com/jckirwan/inregisterai/issues/138), [#140](https://github.com/jckirwan/inregisterai/issues/140), [#141](https://github.com/jckirwan/inregisterai/issues/141), [#149](https://github.com/jckirwan/inregisterai/issues/149) and [#150](https://github.com/jckirwan/inregisterai/issues/150).

## Context

Two rebuilds of a real content-driven site, with every hand-built part removed, could not draw some ordinary looks. Outside links that used to open a new window opened in the same one. A reference name was bold with no line under it. A quiet pill had a faint edge. A close button was a bare symbol in a colour. A text button was 16px tall. Chips were regular weight with small corners and no edge. Pictures came from the same calls as the words beside them, were cut to a height, sat in a corner of their box, and opened full size in a new tab.

Three of these go against lines of accepted records:

- 0024 says a link keeps an underline, so colour alone never marks it.
- 0024 says a quiet button has no edge and no shadow.
- 0031 says a picture's address comes only from content.

## Decision

- **Where a link opens is one setting on the link atom, and on every block that draws a link** (by the maintainer). `opens: here | new`, with `here` the default, is on `link`, `outside-link` and `image` (with `fullsize`), and a card that draws a link with `cover` has it through those blocks. `new` sets `target="_blank"` and `rel="noopener noreferrer"`, so the new page cannot reach back into this one, and tells people a new window opens: the words of `newwindowlabel`, from content, follow the link's name for a screen reader, and a block that shows icons draws the brand's new window symbol (`external-link`, now one of the icons every set must have) after its words, unless the use names an icon of its own. Without the words the check refuses the use (IR136), and the block opens the link here. A client router never takes a link that opens a new window.
- **The check refuses `opens` on a block that is not a link** (IR139): a coded block whose web code draws no `<a>`, or a composite that hands the setting to nothing. It also refuses values other than `here | new`, and a card with no `newwindowlabel` word. The card lists the setting, so `find` and `get` show it.
- **The WCAG gate proves it on every page, brand and width**: every link with `target="_blank"` has the words in its name, read by a screen reader, and `rel` with `noopener` (WCAG 3.2.5, technique G201).
- **An outside link's name has its own look**: `size`, `weight` and `face` are steps, and `case` is the fixed list. `underline: none` takes the line off the link look, **only with a bold or heavy weight** (IR136). Weight is a cue that is not colour (WCAG 1.4.1, technique G182), so the rule of 0024 still holds in its purpose: colour alone never marks a link. This changes the line of 0024 that says a link keeps an underline, for `outside-link` only. A tone on a link with no line is still refused (IR132).
- **A quiet button may have an edge.** Its width is a brand setting, `--button-quiet-border-width`, which is none unless a brand sets it. Its colours are the quiet step's own edge colours, at rest, under a pointer and pressed. It has no contrast floor, because the button's words already mark it. This changes the line of 0024 that says a quiet button has no edge. The text step still has none.
- **A button's icon has its own size and tone**: `iconsize` is a step of the icon scale and `icontone` a step of the tone scale, on `button`, `outside-link` and `close-button`. Every tone is held readable on the brand's surfaces, not on a button's own fill, so a tone needs an emphasis with no fill of its own (secondary, quiet or text), refused otherwise (IR136), and not drawn on a filled button.
- **A close button takes an emphasis.** With `text` it is the bare symbol: no fill and no edge, in the text colour or its `icontone`, on whatever surface it sits on. It stays at least the tap size each way.
- **A text button may be as short as its words** (`reach: words`), under 24px. This is the spacing exception of WCAG 2.2 2.5.8, which 0029 already allows. The check holds what it can read: only on the text emphasis, never with a density or a tap step (IR136). The WCAG gate holds the rest: it measures the 24px circle round every target on every page, brand and width.
- **A tag and a badge take `weight` and `round`**, steps of the weight and radius scales, in place of medium weight and the pill. **A tag may have no edge** (`edge: none`) only with a data fill, which is held at 3:1 against the page, so the fill marks it (IR136).
- **A picture's address may come from a call's answer**, as well as from content. A page binds `picture` to `data.*`, or to an item of a list over `data.*`, with no helper. The answer's shape must have `src` and `alt` (IR105). The answer arrives only while the site runs, so the check cannot read its addresses or its host. The block holds the rule at draw time, as it does for content handed in at run time: an address off `pictureHosts`, or blank alt text, draws nothing. A definition that lists no picture hosts could never draw such a picture, so the check refuses the bind (IR832). (Replaced by [0101](0101-small-display-parts.md): an answer may hold a path on this site, and IR832 is retired.) While the answer is pending nothing is drawn, so there is never a broken picture. This changes the line of 0031 that says a picture comes only from content.
- **A picture may be cut to a height and placed in its box.** `maxheight` is a step of a new `mediaheight` scale (`short`, `regular`, `tall`), each a brand setting with a shared default. `place` is a fixed list (centre, the four edges and the four corners, with start and end following the reading direction), like `fit`: it changes no colour or size.
- **A picture may be a link to its full size** (`fullsize`), named by its alt text, and opens a new window with `opens: new`, like any link. A decorative picture is never a link.
- **Font and picture files can land where the site serves them.** `generate --files <dir>` writes each one under `<dir>/assets/files/` as well, for a site that serves a folder as it stands.

## Left for later

- **An icon tone on a button inside a band.** A band moves the tones to its own surface, but a quiet or secondary button keeps the brand's button surface, so an accent icon on such a button inside an inverse or strong band fell under 3:1 in the WCAG gate. The sample page no longer shows that use. The check cannot see it today, because a rule of `together` reads one use, not what it sits in. Until a rule holds it, give `icontone` only outside a band. A bare close symbol has no surface of its own and passed.

- **Sizes for the screen** (`srcset` and `sizes`) need a way for a picture host to say how it resizes, and pixel widths a brand's media steps do not give. That is its own record.

## Consequences

- A link, an outside link, a button, a close button, a tag, a badge and a picture each gain settings, every one a step of a scale or a fixed list, and every pair that fights is a `together` rule (IR136).
- New brand settings with defaults: `--button-quiet-border-width` and the three `--media-height-*` steps. No sample brand needs to change.
- New check codes: IR139 (`opens` on a block that is no link) and IR832 (a picture from an answer with no hosts listed).
- A picture from a call's answer is held by the check only for its shape and the host list being there. The rest is the block's, as for content handed in at run time (0031).
