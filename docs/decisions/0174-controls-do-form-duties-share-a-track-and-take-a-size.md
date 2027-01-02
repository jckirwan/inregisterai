# 0174. Controls do their form duties, share a track, take a size and say more than they show

**Status:** Proposed, 2026-12-31. Changed in part by [0237](0237-a-typed-colour-is-a-field-with-a-behaviour.md).
**Waits for:** the maintainer's yes at the merge.
**Box:** Components: atoms (`button`, `link`, `toggle-button`, `checkbox`, `radio`, `switch`, `slider`, `form`) and the behaviour registry; UI config and brand: base UI config

## Context

A rebuild of other kits' components found things these atoms could not express, or did wrong. Each addition below is a named setting or behaviour, so a tool can still only build what fits.

## Decision

- **A whole control has named sizes.** The scale `controlsize` has `small` and `large`. One class sets the control's height, words, mark or track, symbol and side room, each a brand setting. No step may be under 24px ([0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md)). It refuses `tap`, `density` and `size`, which set the same things.
- **Words and more.** `spokenlabel` is a fuller spoken name. It must hold the words shown (WCAG 2.5.3): the check holds it for shared words (IR235), and the block for bound ones. `description` is a second line that describes the control and is no part of its name. It takes the control's own colour, so it adds no colour pair. `iconplace` gains `top` on `button` and `link`, which widens [0020](0020-any-label-can-carry-an-icon.md).
- **Form duties.** A `button` takes `name` and `value`: with `submits` they go as any submit button's do, and without they are added as the form's data is gathered, so the value picked from a list is sent. `pick-option` tells a named button what was picked. `switch` takes `value`. `resets` puts every field back to how it started, and `form` raises `reset`. `form` takes a `name`, and the behaviour `join-form` puts controls elsewhere into it.
- **Sending when a code is complete** is the behaviour `send-when-full`. It needs the words that say so, read with the field (WCAG 3.2.2).
- **Read only** is `readonly` on `checkbox`, `switch` and `slider`. A radio has no read only state in ARIA, so it takes none.
- **Several thumbs on one track** is the behaviour `one-track` over ordinary sliders, so each thumb stays the browser's own control with its own name. A recipe, `price-bands`, uses it. `keep-apart` stays for two sliders apart.
- **A slider** takes `upright`, `marks` at their own values (IR236), `showvalue` and `bigstep`. The value over the thumb is always shown, never only under a pointer.

## Turned down

- **One atom that draws two thumbs.** It would need its own names, values and keys for each, which ordinary sliders already have.
- **A hidden field for a picked value.** Only atoms that are fields draw inputs. The form asks instead.
- **A size on every part apart.** Six lengths on a use is drift. One step sets them together.
