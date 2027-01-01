# 0201. Motion, focus on opening, timing, and showing and hiding parts

**Status:** Proposed, 2027-01-01, changed by [0217](0217-folding-by-clip-and-more-that-shows-and-takes-focus.md)
**Waits for:** the maintainer to accept or refuse it at the merge.
- Changes: [0040](0040-layout-steps-per-screen-and-motion-on-view.md), [0165](0165-the-whole-list-of-behaviours.md), [0187](0187-notes-are-a-list-in-state-that-any-part-changes.md)

## Context

Rebuilding other kits' components from settings alone fell short where something moves, waits, takes focus or is shown only for a while. Some of it had been left out for scope only.

## Decision

**What a node says about its own coming and going.** `enter` and `leave` take more steps: `slide-end`, `drop`, `scale`, `pop`, `unfold`, `widen`, `turn`, `skew`. A node may name `pace` (quick, steady, slow), `ease` (brand, linear, in, out, spring) and `delay` (short, regular, long). `keepmounted` keeps what `when` hides, out of sight and out of reach. `focusfirst` says where focus goes first. `reveal: "hover"` keeps actions unseen until their area is pointed at or has focus, and always shows them where there is no pointer.

**What moves while shown.** Atoms name it with `motion`: an icon spins, pulses or turns in when swapped, words shimmer, a badge or status dot sends out a ring, digits roll, a button's icon turns in, and a card sends a light round its edge twice.

**Behaviours.** New ones: `hold-focus`, `revert-after`, `advance-value`, `tell-arrival`, `slide-mark`, `share-box`, `tilt`. `focus-restore` gains `back`, `hover-tip` gains `wait`, `linger` and `warm`, `dismiss` gains `stays`, `disclose` gains `motion` and `pace`, `live-region` gains `newonly`.

## What holds

- Every movement is opacity, translate, scale, rotate or skew. None of it runs for a person who asked for less motion. A wait still waits, since it is time and not motion.
- A loop is for work going on. A light that is only decoration stops in under five seconds (WCAG 2.2.2).
- Something kept for hover stays in the Tab order, is read out, shows on focus, and is always seen on touch (WCAG 2.1.1).
- A note cannot be set to go at once, and cannot stop being something the pointer can move onto (WCAG 1.4.13).
- A panel that stays open when focus moves on still closes when it would hide what has focus (WCAG 2.4.11).
- Shimmer uses two shades that are both readable. No word is faded.

## Turned down

- Times, curves and angles typed on a use. They are named steps.
- Custom transitions written as CSS or code.
- Animating height or width. `unfold` and `widen` scale instead.
- Turning with the device's own tilt, which asks for a permission to decorate.
