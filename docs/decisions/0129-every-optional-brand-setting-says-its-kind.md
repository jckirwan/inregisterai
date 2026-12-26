# 0129. Every optional brand setting says its kind

**Status:** Accepted, 2026-12-26 (#387)

**Box:** UI config and brand: base UI config.

## Context

A look is a named step, not a typed number ([0024](0024-per-use-looks-are-named-steps.md)). The optional brand settings grew from 11 to 399, and the rule did not grow with them. No setting said what it took, so the door could only ask whether a value was safe text. A length could be a colour, a shadow could be any shadow, and two settings could not be set at all: `--card-border-image` needs an address, and `--title-fill` needs a gradient, and a brand value may hold neither.

## Decision

**Each entry of `brands/optional.json` says its `kind`.** A measured kind also says a `least` and a `most`, or a `scale` whose steps it names. `values` lists the words of a keyword, or words another kind takes beside its own.

The kinds are `colour`, `length`, `length-or-share`, `margin`, `time`, `number`, `weight`, `tracking`, `share`, `angle`, `shadow`, `easing`, `keyword`, `font`, `stretch`, `place`, `extent`, `gradient`, `image`, `icon-set` and `synthesis`. None of them takes any text.

- **A value of another kind is refused (IR536).** It is read with every `var()` followed. The product's default is always taken.
- **A setting with no kind is refused (IR537)**, so a new look cannot be a free one.
- **A shadow is a step of the shadow scale**, or `none`. `--halo-size` and `--tip-arrow-size` are steps of the space scale, or `0px`. A step is named itself, or through a setting that names one, such as `var(--card-shadow)`.
- **A length that follows the screen is held at both ends**: at screens from 320px to 3840px wide and 240px to 2160px tall.
- **`--card-border-image` names a registered image** ([0014](0014-assets-registry.md)), then how it is cut, such as `frame 30 stretch`. The stylesheet writes the address. An image a brand names counts as used.
- **`--title-fill` takes a `linear-gradient()`** of colours, places and a direction, and nothing else. It is the one value of a brand that may call it. Where the title's letters are see-through, each of its colours is held at 3 to 1 on the page (IR505), since the words are large.
- **A setting with a rule of its own is told by that rule** (a toast's time, a print margin, a line height), not once more by IR536.
- **A test brand sets every optional setting** to something other than its default (`tools/a11y/every-setting.css`). The floors read it in the tests, and the `set` section of the accessibility gate draws every sample page in it.

## Consequences

- A value a site wrote that is not of its kind is now refused. `migrate upgrade` does not rewrite it: no one right value exists. The message says what the setting takes.
- A site's own `brands/optional.json` must give each entry a kind.
- A released library from before this record gives its settings no kind. A library is locked, so those settings are left unchecked until the site takes a newer release.
- A new shadow is a new step of the shadow scale, set in every brand.
