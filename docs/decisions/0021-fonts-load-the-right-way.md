# 0021. Fonts are named by family and load the right way

**Status:** Accepted, 2026-12-12. Changed by [0036](0036-fonts-follow-the-site-and-files-go-through-register.md): a brand may opt in to setting `font-synthesis`. That is off by default: the stylesheet writes none, so the site's own choice stands. One line is changed by [0071](0071-a-brand-may-ask-for-the-devices-own-font.md): a brand may ask for the device's own font with no warning.
**Box:** UI config and brand: assets registry

Replaces the line of [0014](0014-assets-registry.md) that says a brand names a font as `font-body: figtree`. The rest of 0014 stands.

## Context

0014 said a brand names a font asset by its asset name and the registry resolves it. Building fonts showed two things. A brand's font settings are plain CSS stacks that a browser, the check and a person all read, so a new naming syntax inside them would be one more thing to learn and to parse. And a font that is registered but loads late moves the page when it arrives, which fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)) for the first view of every page.

## Decision

- A brand uses a registered font by putting its **family** first in a `--font-*` setting, such as `--font-body: "Figtree", system-ui, sans-serif;`. Each family is registered once: two fonts with one family are refused (IR814). A family nobody registered is allowed, with a warning, because it looks different on each device (IR816).
- Font files are WOFF2 only, kept once under the SHA-256 of their bytes, and served at that address forever (`cache-control: immutable`).
- Text shows at once (`font-display: swap`). While the font loads, it is drawn in a local font sized and shifted to take the same room. The registry measures the brand's font from its own file, at the weight, width, style and case each brand draws it at, and writes that fallback face. A font may ask for `optional` instead; never `block`.
- A page preloads only what its first screen needs: the brand's body face and heading face, Latin, upright.
- The browser never invents a bold or an italic (`font-synthesis: none`). The check warns when a brand uses a weight its font does not have.

## Consequences

- A brand changes its fonts the way it changes a colour: register the font, put its family first.
- The fallback cannot be perfect: two fonts differ letter by letter, so an odd line can still break one word sooner or later. It can be measured, and was, in a browser with the fonts blocked and then loaded.
- Every value from a font entry that reaches a stylesheet is checked at the door first, because a stylesheet is code every site runs.
