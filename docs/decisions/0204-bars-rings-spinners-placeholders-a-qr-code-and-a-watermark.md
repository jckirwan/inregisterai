# 0204. Bars, rings and waiting signs take more settings, and there are atoms for a QR code and a watermark

**Status:** Proposed, 2027-01-01. Changed by [0216](0216-marks-rows-and-clocks-take-the-rest.md), which gives a straight bar a width
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms. UI config and brand: one scale and four settings. Changes [0181](0181-a-ring-look-and-slices-of-a-whole.md), which left out several rings one inside another

## Context

Rebuilding what other kits show, from settings alone, fell short on how thick a line is, what it looks like, rings of several parts, how a placeholder waits, and two things nothing drew: a QR code and a mark tiled over a page.

## Decision

- **`thickness` is a scale**: `hairline`, `thin`, `regular`, `thick`, `heavy`. Regular is `--meter-height`. `progress`, `meter`, `busy` and `divider` take it. A block with no step is as before. The steps need not rise with a brand's `--meter-height`, so no brand that sets it is refused.
- **`progress` and `meter`** take `tone`, `round`, `track`, `finish` and `upright`. A meter is a reading, so its finishes are the still ones: nothing on it moves. A finish or an upright bar is drawn by the block, with the browser's element kept, unseen, for a screen reader. Only `translate` moves, not for a person who asked for less motion, and not once the bar is full.
- **A ring takes `sections`**, on up to four rings one inside another, each in a data colour. A reading is a mark across them. A screen reader hears each name and figure, so colour is not the only carrier there. To the eye, the words or list beside it say which is which. It also takes `sweep`, and `size`, `weight`, `numbertone` and `wordsplace` for its words.
- **`busy`** takes `look` (`ring`, `dots`, `bars`, `square`), `thickness` and `track`. **`placeholder`** takes `round`, `wash`, `motion` and the shape `cover`.
- **A data colour as the line of a bar, a ring or a spinner needs 3 to 1**, as a shape does, not the 4.5 of words (IR513).
- **`qr-code` is an atom.** The product writes the encoder from the standard. It is in the atom's own file, so a page without one loads none of it, and a server draws it. Its dark and light are `--qr-ink` and `--qr-paper`, held 7 to 1, in a dark mode too.
- **`watermark` is an atom.** One pattern tiles any height with nothing measured. A screen reader passes over it, and words over `--watermark-ink` are held to 4.5. That floor counts where a page, a composition or a variant draws a watermark, or where the brand sets the ink. So do those of a filled or nested disclosure and of coloured code: a brand is not held to a look no page draws.

## What is not built

- A note that follows a pointer over an arc: it would be reachable by pointer alone. A list beside the ring says the same to everyone.
- A heading role on a placeholder: a heading with no words is announced as nothing.
- A free start and end angle: the arcs are named.

## What was weighed

- **A ring atom of its own** for sections. It would be a second name for the same reading.
- **Drawing every bar ourselves.** The browser's own keeps what it does in forced colours, so only a finish or an upright bar leaves it.
