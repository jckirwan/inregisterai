# 0029. Fonts follow the site, and files may go through register

**Status:** Proposed, 2026-12-13. Asked for in issues #82 and #83; waits for the maintainer.
**Box:** UI config and brand: assets registry, the generated brand stylesheet

Replaces two lines of earlier records. From [0021](0021-fonts-load-the-right-way.md): "The browser never invents a bold or an italic (`font-synthesis: none`)." From [0014](0014-assets-registry.md): "Files are uploaded over HTTP with the write key. An AI tool registers the entry, not the bytes." The rest of both records stands.

## Context

Converting a real site that loads its fonts with its framework's font loader showed three things.

- The brand stylesheet set `font-synthesis: none` on the whole page. A site that relied on a synthetic bold or italic lost it the moment the stylesheet was added. That is the stylesheet changing a page it does not own.
- The stylesheet wrote `--font-body` and `--font-display`. Those are the names most font loaders give their own variables, so the two overwrote each other.
- A font the site already loads could not be named without a warning (IR816), and registering it meant uploading files over HTTP, which an AI tool working through MCP cannot do.

## Decision

- **`font-synthesis` is the brand's to set.** A brand may set `--font-synthesis` to `none` or a list of `weight`, `style`, `small-caps` and `position`. The default, `auto`, writes nothing, so the site's own choice stands. The check refuses any other value (IR516). It still warns when a brand uses a weight its font does not have (IR815).
- **Font settings are prefixed in the stylesheet.** A brand file still writes `--font-body`. The generated stylesheet writes every `--font-*` setting as `--ir-font-*`, and the blocks read those. Other settings keep their names; a later record may prefix them too.
- **A font the site loads itself is registered by family, with no files.** Its entry says `"loaded": "site"` and has no faces. A brand names it by family with no warning. The registry writes no face, stand-in or preload for it. When the site's loader sets a variable, the entry names it (`"variable": "--font-inter"`) and the stack reads it, with the family as its fallback.
- **The MCP `register` tool may carry font and image files.** Each is base64, goes through the same door as `PUT /assets/files` (its kind from its bytes, script in an SVG refused, the same size limit) and is stored under its own hash before the rest of the change is checked. HTTP upload stays.

## Consequences

- Adding the stylesheet to a site changes nothing the brand did not ask for.
- A site that read `var(--font-body)` from the brand stylesheet reads `var(--ir-font-body)` now.
- With synthesis on by default, a heading in italic whose font has no italic face may be slanted by the browser. The stand-in is measured upright, and the slant takes the same room.
- A font the site loads is outside the pixel-perfect promise of 0021: the registry cannot measure a file it never sees, so the site's loader is trusted for the stand-in.
- An AI tool can now put bytes in the registry. The door it uses is the same one a person uses, so nothing new is let in, but a refused change can leave a stored file behind; the check names it (IR826) and `register` can remove it.
