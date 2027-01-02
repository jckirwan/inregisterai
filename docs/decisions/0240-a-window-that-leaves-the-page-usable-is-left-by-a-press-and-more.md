# 0240. A window that leaves the page usable is left by a press outside, a link may open a preview, and a bare bar asks what is really held

**Status:** Proposed, 2027-01-02. Built for the web. Changed in part by [0280](0280-a-window-used-along-with-the-page-stays-open.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the block registry.
- Changes: [0122](0122-back-to-top-is-a-behaviour-and-a-recipe.md), [0200](0200-windows-that-leave-the-page-usable.md)

## Context

Windows, floating panels and pickers rebuilt from settings alone still fell short. A window with `modal: false` held Tab and stayed open at a press outside, though its dialog and drawer say a press outside closes them. A preview with things to press could only hang from a button. A bar with nothing behind it refused a slot, whatever was put in it.

## Decision

- **A window with `modal: false` is not held and not backed.** Tab goes out of it, and a press outside asks to dismiss it, as for any panel. A press in a modal window over it is not outside. `dialog` and `drawer` take `outside: false` to keep one open while the page is used.
- **`disclose` sits on a link.** The press follows the link and does nothing else. A resting pointer and keyboard focus always open the part, so it may hold links and buttons. This is not row 24 of [0165](0165-the-whole-list-of-behaviours.md), content that shows only on hover: the keyboard opens it too, and the linked page holds the same for a finger.
- **A bare bar may hold what draws its own fill:** a primary button, a card with its own surface, a row or stack of those, and a slot where every use puts those. This changes what 0122 says the check refuses.
- **`overlay` takes more places** for a window with no side, named as a layer's slots are, and `drawback` with `giveway`, so a sheet under another draws back.
- **`active-descendant` takes `picked`**, the choice made from the start where the field only searches, and raises `named` with its words.

## Consequences

- A non-modal dialog or drawer that used to stay open at a press outside now closes. Write `outside: false` to keep it.
- A touch on a link with a preview follows the link, so the linked page must hold what the preview holds.
- One element left usable while a modal window is open stays refused (0200).
