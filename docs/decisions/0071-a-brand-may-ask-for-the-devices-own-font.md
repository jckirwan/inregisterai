# 0071. A brand may ask for the device's own font

**Status:** Accepted, 2026-12-22, with the merge of #353. Issue #339. Changes one line of [0021](0021-fonts-load-the-right-way.md): "A family nobody registered is allowed, with a warning (IR816)". Everything else in 0021 and [0036](0036-fonts-follow-the-site-and-files-go-through-register.md) stands.
**Box:** UI config and brand: the assets registry (fonts)

## Context

Many component libraries draw in the device's own interface font by default. A brand could only say that by leaving its font unregistered and taking IR816 on every check, or by registering files it did not want. A warning that is always expected teaches people to skip warnings.

## Decision

- **A brand asks for the device's own font with CSS's own name for it,** put first in a `--font-*` setting and written without quotes: `system-ui` (or `ui-sans-serif`), `ui-serif`, `ui-monospace` or `ui-rounded`. There is nothing new to register and no new setting.
- **That is a choice, so there is no IR816.** Any other family nobody registered still warns, including `sans-serif` alone, a quoted `"system-ui"` and a vendor spelling such as `-apple-system`.
- **Its metrics are unknown.** No file is stored or served, no fallback face or preload is written, and no weight is checked (IR815).
- **The readability floors hold as they do for any brand.** They are measured on colours and least sizes, not on the font.
- **No font may be registered under one of these names** (IR811), since a brand could then not say which it meant.
- **Each target says it its own way.** The web stylesheet keeps the stack as written. iPhone gets a `Font.Design` (`.default`, `.serif`, `.monospaced`, `.rounded`) in place of a family string. MAUI gets an empty font family for `system-ui`, `ui-sans-serif` and `ui-rounded`, which is the platform default; it has no one name for the device serif or monospace, so those keep the stack as written. Laravel views use the web stylesheet, and the phone output writes it no brand settings.

## Options weighed

- **A font asset with `"loaded": "device"`.** It would need one entry registered in every project to say what one CSS word already says.
- **A new setting, such as `--font-source`.** Two settings that must agree, for the same choice.

## Consequences

- A brand on the device font looks different on each device, on purpose. It is outside the pixel-perfect promise of 0021.
- A brand that already put one of these names first loses its IR816 warning, and its Swift and MAUI files now hold the platform's own form in place of the stack string.
