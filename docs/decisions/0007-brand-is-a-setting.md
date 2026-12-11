# 0007. Brand is a setting

**Status:** Accepted, 2026-12-05
**Box:** UI config and brand: base UI config, UI config registry

## Context

Companies run several brands, and an AI tool that types a colour into a block is the start of drift.

## Decision

- A block never carries a brand of its own. Every colour, size, shadow, font and motion a block draws comes from a brand setting.
- Several brands can run at once, chosen by a `data-brand` attribute on the root element or a shadow root.
- Motion is a brand setting, like colour and type.

## Consequences

- A typed-in value in a block is a bug, and the scanner reports it in other codebases.
- Adding a brand never touches a block.
