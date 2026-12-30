# 0138. Whether brand lengths move from a range to named steps

**Status:** Accepted, 2026-12-30, #399. Choice 4 is built as a warning, in issue [#491](https://github.com/jckirwan/inregisterai/issues/491). Would add to [0129](0129-every-optional-brand-setting-says-its-kind.md), which lets a measured setting say a least and a most, or a scale. Turns on [0024](0024-per-use-looks-are-named-steps.md)
**Waits for:** the maintainer to say yes to choice 4, and whether its warning later becomes a refusal, since that refuses brands that pass today.
**Box:** UI config and brand: base UI config

## Context

The product's base has 142 brand settings that take a length. 140 were held to a range, or to their kind alone, and 2 to a scale. 0129 allows either.

A range lets a brand write any length in it, such as `--row-height: 2.3rem`. A step lets it write only some. Of the sample's three brands, 23 of the 25 lengths they write themselves for these settings are typed, not pointed at another setting.

## The choice

1. **Hold them to named steps.** It needs new scales, such as control heights, part widths and gaps, or a way for a setting to name a step of the space scale. Every brand that types one of these lengths is then refused until it picks a step.
2. **Keep the range.** A brand stays free inside the floors and the range. Nothing changes for any site.
3. **Hold new settings only.** A setting added from now says a scale. Old ones keep their range.
4. **Hold them to measured steps.** A setting says a `step` beside its least and most, such as `2px`, and a typed length is a whole number of them. No new names, and a brand still sizes its own parts.

## What is built: choice 4, as a warning

- Each of the 140 settings says a `step`: 0.5px for lines and words, 0.5pt for words on paper, 1px for room, corners and movement, 2px for the sizes of parts, and 4px for widths and the tallest heights.
- A length typed between two steps is a warning (IR548) that names the steps either side. The range still refuses what is outside it (IR536).
- Only what is typed is read. A setting that points at another is held where that one is written. `em`, `ch` and shares of the screen have no fixed size, so no step holds them.
- The steps of a scale, such as `--space-3`, keep their range. A brand sizes those itself, and they are what the rest points at.
- A test holds every length of the base to a step or a scale, so a new one cannot leave it out.

## What it means for a site

Nothing is refused, and nothing is drawn differently. The sample brands and the neutral brand were on the steps already. A site that gets the warning writes one of the two lengths it names, which moves that part by less than one step. `migrate upgrade` does not do it, since it moves pixels and so is a person's choice.

If the maintainer turns the warning into a refusal, that is a breaking change with a release of its own.
