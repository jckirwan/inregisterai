# 0116. An underlined row of tabs and a solid fill have settings of their own

**Status:** Accepted, 2026-12-26. Asked for in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** UI config and brand: base UI config; Components: atoms (`row`, `icon`, `stack`)

## Context

Two brand settings each drove two looks.

- `--tab-selected-surface` fills the chosen tab in every look of tabs. A brand with dark filled pills in one place could not have plain underlined tabs in another.
- [0111](0111-the-action-wash-may-run-to-a-second-colour.md) lets the action wash run to a second colour. Every use of `wash: action` then takes the gradient, so a brand with one had no flat fill of the action colour for a small part, such as an icon's tile.

## Decision

- Two optional settings, `--tab-underline-surface` and `--tab-underline-text`, are read by the underlined look alone. Unset, each is the setting that drove it, `--tab-selected-surface` and `--tab-selected-text`. The words are held at 4.5 on what is behind them: this fill, the shared one, or the page (IR505).
- The wash scale has a step `solid`, `--wash-solid` with `--wash-solid-text`. It is always one flat colour, the action colour unless the brand says otherwise, and is held at 4.5. A stack filled with it gives what is inside the fill's words colour, as `action` does.
- A framed `icon` also takes `fill`, a full data colour, so a tile may be solid in a colour that is not the action colour.

A setting on each use of `tabs` was not chosen. Which looks are filled is the brand's to say, and is the same on every page.

## Consequences

- No brand changes look. Each setting is unset or used by nothing until a page or a brand asks.
- In a dark area and on paper an underlined tab gives up both settings, as the shared ones already do.
