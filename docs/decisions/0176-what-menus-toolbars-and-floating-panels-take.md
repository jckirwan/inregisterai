# 0176. What menus, toolbars and floating panels take

**Status:** Proposed, 2026-12-31 **Waits for:** the maintainer's yes, at the merge
**Box:** Components: behaviours and the behaviour registry, and atoms. Widens [0165](0165-the-whole-list-of-behaviours.md)

## Context

A rebuild of other kits' components could not draw a menu row with a shortcut, name a set of controls as a toolbar, point a panel at its button or open a menu at the pointer.

## Decision

- **A menu row** is still one button. It takes a `hint` at its far end, as quiet words or a key, and keeps a `tone` of its own. `arrowplace: end` puts a submenu's arrow at the far end. A menu may draw its ticks bare. The check holds the tone and the quiet words readable on the menu and on the row under a pointer.
- **Resting** the mouse may open a submenu and, with one menu of a bar open, switch to another. It is asked for with `hover`. Press and the keys do all of it too.
- **On focus** a menu may show its list, asked for with `openonfocus`. Tabs choose as focus moves, as before, and `pressonly` turns that off. Page Up and Page Down move ten items.
- **A toolbar** is a new behaviour, `toolbar-role`: one Tab stop over every control in it, those in nested rows too, with groups and separators a screen reader meets.
- **A panel** may draw an arrow to what opened it, take its gap as a step of the space scale, and open beside where the mouse or finger was. A key opens it beside its button.
- **Focus goes back** also when the panel is removed from the page, or its opener was drawn again.

## Turned down

- **A panel that follows the pointer.** The pointer could never reach it, which WCAG 1.4.13 asks for what shows on hover.
- **A panel that opens only on hover.** 0165 row 24 leaves it out, and it stays out.

## Consequences

- A menu row's words and its hint are both its name.
- No drawn look changes: each of these is asked for. The one change is that a toned button in a menu now shows its tone.
