# 0129. Every brand setting says its kind

**Status:** Accepted, 2026-12-26 (#387)

**Box:** UI config and brand: base UI config.

## Context

A look is a named step, not a typed number ([0024](0024-per-use-looks-are-named-steps.md)). The optional brand settings grew from 11 to 399, and the rule did not grow with them. No setting said what it took, so the door could only ask whether a value was safe text. A length could be a colour, a shadow could be any shadow, and two settings could not be set at all: `--card-border-image` needs an address, and `--title-fill` needs a gradient, and a brand value may hold neither.

## Decision

**Every setting the product reads says its kind, in one place.** Each scale of `brands/scales.json` says its `kind` for the settings its steps read. Each entry of `brands/optional.json` that no scale reads says its own. The settings every brand sets that neither holds, such as `--card-shadow` and `--color-scheme`, are listed in the base's `brands/kinds.json`. No list carried them before: what a brand must set is worked out from what brands set, and from what the atoms read. A measured kind also says a `least` and a `most`, or a `scale` whose steps it names. `values` lists the words of a keyword, or words another kind takes beside its own.

The kinds are `colour`, `length`, `length-or-share`, `margin`, `time`, `number`, `weight`, `tracking`, `share`, `angle`, `shadow`, `easing`, `keyword`, `font`, `stretch`, `place`, `extent`, `gradient`, `image`, `icon-set` and `synthesis`. None of them takes any text.

- **A value of another kind is refused (IR536).** It is read with every `var()` followed. A setting's default is always taken.
- **Every setting a scale's step reads is held to the scale's kind**: required, optional, shared, or new with a step added through the registry. That is the step's setting, each suffix of an `emphasis` step, and each setting the scale's floors name. A setting two scales read must fit both.
- **It is said once.** An optional entry that a scale reads keeps its purpose and default and says no kind. One that says it too is refused (IR537).
- **A shadow step takes a real shadow**, not only the name of another step. A step such as `none` or `auto` lists the word in the scale's `values`.
- **The registry cannot loosen a scale**: a change adds steps only ([0127](0127-scale-steps-apis-and-maps-register-through-the-door.md)).
- **A scale or a setting with no kind is refused (IR537)**, so a new look cannot be a free one.
- **The palette stays free** (`--palette-*`): it is the brand's raw values, and each is held where a setting uses it.
- **A site's own setting that the product never reads stays free.** Nothing the product draws depends on it. A site may hold it by giving it a kind in its own `brands/kinds.json`. That file cannot change a kind the product gives (IR100), or say one a scale or `optional.json` already says (IR537).
- **A release ships `brands/kinds.json`**, and a test fails when the product reads a setting that nothing holds.
- **A field's border takes one to four lengths**, so a brand may draw only the underline, as the sample's brand C does.
- **An optional shadow setting names a step of the shadow scale**, or `none`. `--halo-size` and `--tip-arrow-size` are steps of the space scale, or `0px`. A step is named itself, or through a setting that names one, such as `var(--card-shadow)`.
- **A length that follows the screen is held at both ends**: at screens from 320px to 3840px wide and 240px to 2160px tall.
- **`--card-border-image` names a registered image** ([0014](0014-assets-registry.md)), then how it is cut, such as `frame 30 stretch`. The stylesheet writes the address. An image a brand names counts as used.
- **`--title-fill` takes a `linear-gradient()`** of colours, places and a direction, and nothing else. It is the one value of a brand that may call it. Where the title's letters are see-through, each of its colours is held at 3 to 1 on the page (IR505), since the words are large.
- **A setting with a rule of its own is told by that rule** (a toast's time, a print margin, a line height), not once more by IR536.
- **A test brand sets every optional setting** to something other than its default (`tools/a11y/every-setting.css`). The floors read it in the tests, and the `set` section of the accessibility gate draws every sample page in it.

## Consequences

- A value a site wrote that is not of its kind is now refused. `migrate upgrade` does not rewrite it: no one right value exists. The message says what the setting takes.
- A required setting is now held too. The per-part shadows (`--card-shadow`, `--button-shadow`, `--overlay-shadow`) take a real shadow, typed or pointed at, as before.
- A site's own `brands/optional.json` must give each entry a kind, unless a scale's step reads the setting: then the entry must say none.
- A definition that holds its own whole copy of `brands/scales.json`, with no library, adds each scale's kind to it.
- A shared or required setting that a step reads, such as `--shadow-low` or `--radius-card`, is now refused when it is not of the scale's kind.
- A released library from before this record gives its settings and scales no kind, and has no `kinds.json`. A library is locked, so those settings are left unchecked until the site takes a newer release. Steps a site added to such a scale are unchecked too.
- A new shadow is a new step of the shadow scale, set in every brand.
