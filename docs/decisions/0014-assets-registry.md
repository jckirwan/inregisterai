# 0014. An assets registry in the brand layer

**Status:** Accepted, 2026-12-12. Partly replaced by [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md): a picture from content may come by address, from a listed host. Changed by [0036](0036-fonts-follow-the-site-and-files-go-through-register.md): `register` may upload font and image files through the same door as `PUT /assets/files`
**Box:** UI config and brand: assets, assets registry

## Context

Brands name fonts, but the registry ships no font files. A site shows the brand's fonts only if it bundles them itself, as the React demo does, so a brand change cannot bring a new font. Icons are a fixed set in code. There are no images. That fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)).

## Decision

- The product gets an assets registry beside the UI config registry, following the same pattern as every layer ([0003](0003-three-layers-each-a-base-plus-an-empty-registry.md)): a product base plus an empty customer registry, registered into the one state registry through the checked door, followed live, with a variant per brand.
- Assets are fonts, icon sets and images. Each has an entry (name, kind, a variant per brand, alt text or marked decorative, licence; for a font, its weights and fallback stack) and a file served at a stable address that includes a content hash.
- Everything refers to an asset by name, never by path. (Fonts: a brand names a font by its family; see [0021](0021-fonts-load-the-right-way.md), which replaces the example that stood here.)
- Files are uploaded over HTTP with the write key. An AI tool registers the entry, not the bytes.

## Consequences

- The check can refuse a page that uses a missing asset, an image with no alt text, or a font with no fallback.
- Swapping a logo reaches every subscribed site, like a colour change.
- Images are drawn by the `image` block from a name. The block takes no address, size or words of its own: the entry holds the file, its size, the alt text (a shared word, so it has every language) or the decorative mark, and a picture for each brand that has its own. How an image is shaped where it is used (fit, ratio, radius, size) is not decided here; see [#36](https://github.com/jckirwan/inregisterai/issues/36).
