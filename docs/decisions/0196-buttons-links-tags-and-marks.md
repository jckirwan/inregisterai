# 0196. Buttons, links, tags, keys and marks take a few more settings

**Status:** Proposed, 2027-01-01. Changed in part by [0272](0272-a-link-that-stands-alone-may-have-no-underline.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms (`button`, `link`, `outside-link`, `tag`, `badge`, `key`, `status-dot`, `toggle-button`, `layer`, `region`); UI config and brand: three brand settings

## Context

Rebuilding the controls of other kits from config alone fell short in small ways. Most were a setting one atom had and its neighbour did not. A few were scope calls of older records.

## Decision

- **A link can be off.** `link` and `outside-link` take `disabled` and `reason`. The link has no address, is still said as a link, stays in the Tab order and says why. Its line turns dashed, so it does not rest on colour.
- **A link says when its line shows.** `underline` is `line`, `hover` or `none`. `hover` and `none` need a bold or heavy weight (WCAG 1.4.1), as `outside-link` already asked of `none`.
- **The current one can be marked.** `currentmark` is `bar`, `line` or `fill`, on `link` and `button`, in the colours of a navigation's current item. `button` takes `current`, which says so to a screen reader.
- **A corner is for any button.** `round` no longer needs `iconframe`, and `toggle-button` takes it. This changes [0039](0039-settings-that-go-together-and-a-button-size-of-words.md) where it tied the two.
- **`controlsize` and `size` go together on a button.** `size` sets the words, and `controlsize` the rest, such as a short row with words of the body size.
- **A picture can be the whole of a button.** `button` takes one `image` in a `picture` slot, as `outside-link` does, and is named by its `label`. Other blocks are still refused: a control cannot hold controls.
- **A waiting button may keep its words.** `waitingplace: beside` puts the spinner after them. This adds to [0173](0173-a-button-or-switch-may-be-put-into-waiting-from-outside.md). A waiting link with no icon now hides its words under the spinner, as it was meant to.
- **A tag can be off, short or tall.** `tag` takes `disabled` with `reason`, `density` (brand settings `--tag-height-compact` and `--tag-height-roomy`) and `case`.
- **A badge takes `tone`, `icon`, `ring` and `maxwidth`.** With a widest width its words wrap, so nothing is cut.
- **A key can be dressed.** `key` takes `size`, `face`, `weight`, `tone`, `wash`, `washedge`, `round`, `edge`, `icon` and `iconalone`. The lower edge is the brand setting `--key-edge-foot`.
- **A mark can be any tone and size.** `status-dot` takes `tone`, `iconsize` and `ring`.
- **A mark can sit on the middle of a side.** `layer overhang` moves `top`, `bottom`, `start` and `end` too, and `inset` brings it in.
- **A current bar may stand apart.** `region currentmark: bar`, with the side look, draws a straight bar beside the row.
- **A key reads in a tooltip.** There it takes the note's words colour, with no fill of its own.
- **The frame of an icon alone takes `paddinginline` and `paddingblock`,** such as the small box of a folded trail.
- **Smaller ones.** `button` takes `fullwidth`. `link` takes `badgeplace: start`. `outside-link` takes `spokenlabel`. A brand may move a pressed button with `--button-press-shift`.

## Turned down

- **A link with no line on regular words.** Colour would be all that marks it.
- **Any blocks inside a button.** A screen reader says a button as one name, and a control inside it cannot be reached.
