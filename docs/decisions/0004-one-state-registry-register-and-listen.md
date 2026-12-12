# 0004. Every layer registers into one state registry and listens to it

**Status:** Accepted, 2026-12-08
**Box:** State: state registry and WebSocket

## Context

If brand settings, assets, blocks and pages lived in separate places, a change to one could not reach the others, and a site could show a new brand on old blocks.

## Decision

- The brand config, the assets, the blocks and the pages all register in one state registry.
- Changes go out from it over the WebSocket to a subscription in the brand layer and one in the components layer. The design system is live state, not only files that are built.
- The resolved stylesheet is itself a piece of state, subscribed to like any other.
- A key is sent only when its value changed.

## Consequences

- A brand change reaches every open page without a rebuild.
- "Live" differs by target: a web page takes new settings and new pages; a native app takes new settings and words, not new compiled blocks.
- The registry holds the subscribers in its process, so it runs as one replica.
