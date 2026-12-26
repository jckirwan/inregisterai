# 0110. A side bar has a surface of its own

**Status:** Accepted, 2026-12-26, with the merge of #394. Asked for in issue #375.
**Box:** UI config and brand: base UI config; Components: atoms (`stack`, `region`, `bar`)

Extends [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md). It keeps [0024](0024-per-use-looks-are-named-steps.md): no colour on one use.

## Context

Apps with a dark side bar beside a light page could not be drawn. A filled stack turned their primary buttons to the words' colour. A second brand for the bar is refused (IR240). A drawer on the inverse surface was refused where a quiet button lets the panel show through (IR528). The current link's fill was the highlight, which also drives tabs and menus.

## Decision

- **`stack` takes `surface`**, the same scale a drawer takes. `inverse` is the dark side bar, and words, links, lines, icons and fields inside read on it as in a drawer.
- **An inverse panel may set its own buttons and current item.** Each setting is optional and its default draws what was drawn before: `--inverse-button-surface` and `-text`, `--inverse-quiet-surface`, `-text`, `-hover-surface` and `-hover-text` (pressed follows hover), and `--inverse-nav-current-surface`. The floors and IR528 hold each pair to 4.5.
- **The current item of a side navigation is three settings**: `--nav-current-surface`, `--nav-current-text` and `--nav-current-mark`. Unset, they are the highlight, the words and the action colour.

## Options weighed

- **A new surface step for side bars.** A second dark surface with a dozen settings, for what `inverse` already gives.
- **Keep the brand's action colour on every inverse panel.** All sample brands' dark panels would change.

## Consequences

- A brand that sets none of them draws as before. The one change: a button placed in a segments row is now joined, where it was hidden.
- A section filled with the action wash takes none of the inverse settings.
