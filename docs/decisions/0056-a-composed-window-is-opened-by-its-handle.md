# 0056. A composed window is opened by its handle, not by an open setting

**Status:** Proposed, 2026-12-14, for the maintainer. Nothing in it is built. Follows [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 4
**Box:** Components: the block registry (dialog, drawer); State: UI only (the overlay stack)

## Context

Issue #174 rebuilds the coded overlays as compositions. The lightbox is one now: its full view is an `overlay` on the overlay stack, opened by its own buttons with `{ "open": "view" }`, and nothing outside it says whether it is open.

The dialog and the drawer cannot follow without a choice. Today a page opens each with a setting, `"open": "@state.atoms.dialogOpen"`, and hears `close` to set its value back. In 0053 the overlay stack is the one owner of whether an overlay is open: the page asks the stack, the overlay asks it to close itself, and neither holds a copy. IR147 already refuses `open` on an overlay. A composed dialog that kept `open` would hold a second copy: the page's value says open while the stack has closed it on Escape, until the page hears `close`. That is the two owners 0053 set out to end.

The brief for #174 says a composed block keeps its public names, settings and events. For these two that is not possible inside 0053.

## Options

1. **Open by handle (proposed).** The composed dialog and drawer have no `open` setting and no `close` event. A page places one with a handle and opens it with `{ "open": "edit" }`, closes it with `{ "close": "edit" }`, and reads `@open.edit`. Uses of `open` move with a codemod in `packages/migrate`: the action that set the value becomes an `open` step, and `on close` goes. The check's IR147 fix already says this.
2. **Keep `open` as a request.** A composition whose root is one overlay may take `open`; the runtime turns each change into a request to the stack, and raises `close` when the stack closes it. Every use keeps working, but the page's value and the stack can disagree between a close and the page's answer, and a second, quieter road to the stack exists beside the first.
3. **Keep both blocks coded** until a later record. Nothing changes; `passes` stays for them.

## Decision (proposed)

Option 1. It is the simplest that keeps 0053: one owner, one road to the stack, and nothing new in the runtime. The break is small and mechanical: in the sample, two uses on the atoms page.

Until the maintainer accepts it, the dialog and the drawer stay coded (option 3).

## What the composed dialog and drawer still need, whatever is chosen

These are the pieces #174 lists. None is built yet, because none would be used before this choice:

- **Overlay settings:** `scrolling` (`dialog` or `body`), and parts that stick to its top and bottom while it scrolls. The simplest shape is a `top` and a `footer` slot on `overlay`, as `layer` has named slots: the atom keeps the sticky top, the scrolling body (a named region reached by Tab when only it scrolls), the footer fade tied to its own scroll, and the shared padding with less where two parts meet. A slot with nothing in it takes no room.
- **A behaviour:** `reset-on-open` (or a `first` read on `select-one`), so every set of tabs inside goes back to its first tab each time the window opens.
- **For the drawer only:** overlay `side` (`end`, `start`, `bottom`, `top`), `motion` (`slide`, `spring`, `fade`, `none`), `surface` (with the inverse surface's own colours, as [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) says), and `print`, so a page can print an open drawer with `print: show`. A title with an icon is a `row` of `icon` and `heading`, which the atoms already do.

## Consequences

- With option 1, `passes` leaves the dialog and the drawer with their code, as it left the popover and the lightbox.
- The accessibility gate's checks for the dialog (the second Escape, the scroll regions and fades, the tab reset) move to the composed dialog unchanged, and it replaces the coded one only when it passes them.
