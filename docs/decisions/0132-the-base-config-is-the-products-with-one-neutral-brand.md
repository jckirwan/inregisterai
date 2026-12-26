# 0132. The base config is the product's, with one neutral brand

**Status:** Accepted, 2026-12-26 (#388)

**Box:** UI config and brand: base UI config, base assets, the UI config registry.

## Context

[0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) draws each layer as a base the product ships and an empty registry the customer fills. In the brand layer the base config sat in the sample, beside the sample's brands, so nothing said where the base stopped and the sample started. A release lifted it out. A new project on a hosted registry started with a copy of the host's brand, and with any font that brand named and the project did not have.

## Decision

- **The base config is in the product's base**, `packages/definition/base/brands/`: `shared.css`, `floors.json`, `optional.json` and `scales.json`. The sample keeps its brands, and a `shared.css` of its own for one setting, the code font it registers a file for.
- **Every definition stands on one base.** Built on a library, it is the library's copy. Built on no library, it is the product's own, as the base icon set already is.
- **A definition's own files only add to the base.** Its shared values and optional settings win over the base's of the same name. Its floors are added, and one that says what a base floor says is held once. Its scale file adds steps. A scale it writes whole, with `reads`, stands in place of the base's, so a folder written before this record loads as it did.
- **A release copies the base**, whatever the definition it is built from adds.
- **The door writes only the definition's own files.** No service writes the base.
- **The product ships one brand, `neutral`**: the reader's own fonts, plain greys, colour only where a meaning or a chart needs it, no files to fetch. It passes every floor. It is a starting point, not a look, and it carries no kit's look or name. A release has it at `library/brands/neutral.css`.
- **A new project starts from the neutral brand.** A project made before keeps the brand it started from, since its saved changes are laid over that file.

## Consequences

- A site on a released library changes nothing: its base is still in `library/brands/`.
- A definition copied from the sample before this, with whole base files, still loads, but the check refuses it: its copy of each scale says no kind (IR537, [0129](0129-every-optional-brand-setting-says-its-kind.md)). Removing the four copies, and keeping only what the site added, makes it follow the product's base and pass.
- A definition built on no library now stands on the base even with no file of its own, so its brand is held to the floors.
- A registry's store may hold copies saved at the old paths, such as `brands/scales.json` or `brands/shared.css`. The repository no longer has the first, and the second now holds one setting, so the copy is dropped at the next start, with the rest of the change it was saved with, as for any file the repository changed. The log names each one.
- A draft from `migrate capture` with no library holds only the steps it adds, each placed with `after`.
- The base's `--font-code` was `"JetBrains Mono"`, a file of the sample's. It is now the reader's own monospace. A site on a release that bundles JetBrains Mono and relied on the shared value writes `--font-code` in its own `brands/shared.css` ([0021](0021-fonts-load-the-right-way.md)).
- The product ships no font files. Whether it should is not decided here.
