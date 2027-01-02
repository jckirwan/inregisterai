# 0298. An open button may hold its fill

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config (button settings).

## Context

While a menu, a popover or a panel is open, many brands keep a fill on the button that opened it, so a person sees what it belongs to. Here the button went back to its look at rest as soon as the pointer left it.

## Decision

- **`--button-open-look` says what a button looks like while what it opens is open** (`aria-expanded`): `none`, as before, `hover` or `press`. Each kind has its own, such as `--button-quiet-open-look`, which follows the first unless the brand sets it.
- **There are no new colours.** The button holds the fill, words and edge its kind already has in that state. Those pairs are already held by their floors on the page, and in a dark area.
- **Pressing it still shows the press.** A toggle button, a disclosure, a menu bar's button and a button drawn as its symbol alone keep their own looks.

## Consequences

- Nothing is written in the stylesheet until a brand asks, so no page changes.
- The settings are read when the stylesheet is written. Setting one on a page changes nothing.
