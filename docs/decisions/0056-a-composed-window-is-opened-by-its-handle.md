# 0056. A composed window is opened by its handle, not by an open setting

**Status:** Proposed, 2026-12-14, for the maintainer. Option 1 is built for #174, ready for the maintainer to accept by merging it. Follows [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 4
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

The dialog and the drawer are compositions in `definition/blocks/`, shipped as cards beside the coded blocks. Their code, `dialog.ts` and `drawer.ts`, is gone. A page places one with a `handle`, opens it with `{ "open": "<handle>" }` and closes it with `{ "close": "<handle>" }`. A use that still sets `open`, or hears `close`, is refused by the check (IR105 and IR108, as for any setting or event the card does not have).

`migrate open-by-handle <definition> [--write]` (in `packages/migrate`) makes the move in a definition: it takes `open` and `on close` off each dialog and drawer use, gives the use a handle (the one it has, or one made from the open value's name), rewrites every action that only set that value into an `open` or `close` step, and takes away the state values and actions nothing uses any more. Without `--write` it says what it would change. It is a command of its own, not part of `migrate fix`, because `fix` reads only the scan's findings.

## What the composed dialog and drawer still need, whatever is chosen

These are the pieces #174 lists. Each is built, where this list says:

- **Overlay settings:** `scrolling` (`dialog` or `body`), and parts that stick to its top and bottom while it scrolls. The simplest shape is a `top` and a `footer` slot on `overlay`, as `layer` has named slots: the atom keeps the sticky top, the scrolling body (a named region reached by Tab when only it scrolls), the footer fade tied to its own scroll, and the shared padding with less where two parts meet. A slot with nothing in it takes no room.
- **A tab reset:** built as an overlay setting, `resettabs`, not a behaviour. As it opens, the overlay sends the event `ir-first` (it does not bubble) to every element with `role="tablist"` inside it. A set of tabs answers by going back to its first tab. That is the whole contract, so the tabs can be coded or composed.
- **For the drawer only:** overlay `side` (`end`, `start`, `bottom`, `top`), `motion` (`slide`, `spring`, `fade`, `none`), `surface` (with the inverse surface's own colours, as [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) says), and `print`, so a page can print an open drawer with `print: show`. A title with an icon is the heading's own `icon` setting, drawn before its words in the heading's tone. A `row` of `icon` and `heading` could not follow the title's tone, as the `icon` atom takes none. Swiping the drawer back toward its side closes it, by the behaviour `swipe-dismiss`, beside `dismiss` and its close button.

## Consequences

- With option 1, `passes` leaves the dialog and the drawer with their code, as it left the popover and the lightbox. A composition that binds one of its own settings to a part (`"tap": "@props.closetap"`) is what the scanner now names, so its advice for `ir-dialog ir-close-button` is still `closetap`.
- The accessibility gate's checks for the dialog (the second Escape, the scroll regions and fades, the tab reset) move to the composed dialog unchanged, and it replaces the coded one only when it passes them.
