# 0243. Keys, focus and a bar that holds once passed

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms, behaviours

## Context

Rebuilding real components found things a page could not ask for: arrow keys inside one part, a toolbar's first stop named by the page, a chosen one let go, a new chat turn held near the top, focus that comes in and is not given back, and a bar held once it is scrolled past.

## Decision

Each is a setting on something that exists. No new atom and no new behaviour.

- `shortcut` with `within`: one character, an arrow, Home, End, Page Up or Page Down may stand alone, as it is heard only while focus is inside that part (WCAG 2.1.4). The check's IR159 says the same. Left and Right turn round right to left. A field, a radio or a slider keeps its own arrows.
- `roving-focus` takes `from`, a field whose up and down arrows go into the items. A disclosure's header counts as its item.
- `toolbar-role` takes `first`, the key of the item that holds the stop.
- `focus-restore` takes `giveback`. With false it only moves focus in.
- `hold-focus` takes `move`: a press, by key too, takes focus to the part.
- `scroll-to` takes `peek`, a step of the space scale. A short last turn gets room under the rows until it is long enough.
- `bar` takes `pinpast` and raises `pin`. It keeps its place with an empty box while it is held. Its code is loaded when a bar asks for it.

## What is left out

- A chosen radio let go by a second press. [0197](0197-lists-say-more-and-take-more-keys.md) stands: a radio cannot be unticked, so `pick-one` has no `unpick`. A one-of-three that may be none is three buttons with `pressed`, bound to one local value that a press on the chosen one empties.
- A second way to move focus from code, such as a focus manager. A site's code has the browser's own `focus()`.
- A bar held once passed inside a box that scrolls. It is held to the screen, past what holds it.
