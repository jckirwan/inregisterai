# 0275. One use takes more looks of its own, by name

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: base UI config and brand settings. Components: atoms.

Adds to [0024](0024-per-use-looks-are-named-steps.md), [0038](0038-a-tap-size-for-one-use.md) and [0206](0206-a-named-step-on-every-size-an-atom-reads.md).

## Context

A set of components rebuilt under a new brand kept needing one thing changed in one place, where the only choice was a brand setting that changes it everywhere. A square brand could not round one tag. One banner could not have a stronger scrim than the next. One accordion could not turn its arrow its own way.

## Decision

Each is a name, and each name reads a brand setting. Nothing takes a value.

- **Two corners.** The radius scale gains `small` (`--radius-small`, 4px) and `medium` (`--radius-medium`, 6px).
- **A scrim's strength.** `scrimstrength: soft | strong` on a stack. The words are held over a white and a black picture at each strength a page asks for.
- **A window's backdrop.** `backdrop: faint | deep`.
- **A window's corner.** An overlay has a `corner` slot: fixed to the top corner of the screen at the reading end, inside the dialog for the keyboard, on the scrim.
- **A row of tabs.** `tabweight`, `chosenweight`, `barthickness`, and `railthickness` with `none`.
- **A disclosure.** `arrowturn: flip | side | none`, `closedicon` with `openicon`, `look: filled-summary`, and `arrowgap`.
- **A panel under a line.** `joinedabove` on a stack and a card leaves out the top edge.
- **An underlined field's line.** `--field-underline-line`, `--field-underline-focus` and `--field-underline-open`, each at 3 to 1.
- **A link that is a heading.** `rank` on a link and an outside link. The block says so through the element's internals, so the anchor stays the one control. A page drawn on a server says it once the block wakes.
- **Every page.** The `all` part of `page-window`, up to 500 links, and the recipes `pagination-every` and `pagination-every-button`.
- **Side room on any button.** `paddinginline` no longer needs the text emphasis.
- **A gap on an inline list** is the room between its items. It did nothing before.
- **A link drawn as a button** is held in a filled area as a button is (IR528).

## What a site adds itself

A scale takes a step a site adds ([0127](0127-scale-steps-apis-and-maps-register-through-the-door.md)), so the product does not ship one for every measure: 12px words on a text (a `size` step), a 20px or 24px icon (`icon`), a tag's side room (`space`), a line height of 1 (`leading`), a picture column of 18rem (`maxwidth`), a 3px bar (`thickness`).

## Refused

A scrim under the strength its words need. A field line under 3 to 1. A link alone with no underline and no other mark ([0024](0024-per-use-looks-are-named-steps.md), [0065](0065-a-link-in-a-navigation-may-drop-its-underline.md)). A typed size or colour on a use.
