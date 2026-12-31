# 0031. Content may supply a picture's address, only from listed hosts

**Status:** Accepted, 2026-12-13. One line is changed by [0101](0101-small-display-parts.md): a picture from content may be a path on this site. Extended by [0209](0209-slides-pictures-frames-and-files.md).
**Box:** Components: atoms (`image`); UI config and brand: assets registry

## Context

[0014](0014-assets-registry.md) says everything refers to an asset by name, never by path, and the `image` block draws only registered pictures. A site whose photos and logos live in a content system could not draw them without registering each one, by hand, as it changes ([#73](https://github.com/jckirwan/inregisterai/issues/73), part 2). That fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)).

Letting a page take any address would let in pictures from anywhere, typed by anyone, with no alt text.

## Decision

- **Content may supply a picture's address.** The `image` block takes either `name` (a registered image) or `picture`, never both (IR825). A `picture` is `{ src, alt, width?, height? }`.
- **Only from hosts the definition lists.** `pictureHosts` in `inregister.json` is a fixed allow-list of exact host names, such as `pictures.example.com`: no scheme, port, path or wildcard (IR829). Left out, no content picture is drawn. The address must be a full `https:` address on a listed host, with no port, name or password of its own.
- **Only from content.** A page binds `picture` to its content with `$bind`. A picture typed into a page, passed through a helper, or bound to data or shared state is refused (IR826). A composite may take a picture in a setting and pass it on, and the page binds that setting to content.
- **Alt text comes from content and is required,** in every language. A content picture cannot be marked decorative. Blank alt text is refused (IR828), and a content shape that leaves `alt` out cannot be bound to `picture` (IR105).
- **Anything else is refused,** by the check for content in files (IR827 for the address, IR828 for alt text), and by the block at draw time for content handed in while the app runs. The block then draws nothing, marks itself `data-ir-missing`, and says why on the console.
- **Content helpers** turn a content system's own shape into this one. `fromContentfulAsset` is the first: the file's address made `https:`, the description (or title) as alt text, and the size.
- **This changes 0014 for content pictures only.** Fonts, icon sets, logos and every registered image are still referred to by name.

## Consequences

- Pictures that change with content are drawn without a register step.
- The registry does not hash or store these files, so it cannot vouch for what is at the address, and a brand cannot have its own picture of it. A logo, or anything a brand changes, is still registered.
- A site should list the same hosts in its Content Security Policy (`img-src`).
- Shaping (`fit`, `ratio`, `round`, `width`) works the same for both kinds of picture.
- The check sees only content in files. Content handed in at run time is held by the block alone, with the same rule.
