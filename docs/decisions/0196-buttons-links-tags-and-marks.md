# 0196. Buttons, links, tags, keys and marks take a few more settings

**Status:** Proposed, 2027-01-01
**Box:** Components: atoms (`button`, `link`, `outside-link`, `tag`, `badge`, `key`, `status-dot`, `toggle-button`); UI config and brand: three brand settings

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
- **A badge takes `tone`, `case` and `icon`.**
- **A key can be dressed.** `key` takes `size`, `face`, `weight`, `tone`, `wash`, `washedge`, `round`, `edge`, `icon` and `iconalone`. The lower edge is the brand setting `--key-edge-foot`.
- **A mark can be any tone and size.** `status-dot` takes `tone`, `iconsize` and `motion: pulse`. The pulse runs three times and stops, so it needs no pause (WCAG 2.2.2).
- **Smaller ones.** `button` takes `fullwidth`. `link` takes `badgeplace: start`. `outside-link` takes `spokenlabel`. A brand may move a pressed button with `--button-press-shift`.

## Turned down

- **A link with no line on regular words.** Colour would be all that marks it.
- **Any blocks inside a button.** A screen reader says a button as one name, and a control inside it cannot be reached.
- **A pulse that never stops.** It would need a way to pause it.
