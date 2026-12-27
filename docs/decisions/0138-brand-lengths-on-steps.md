# 0138. Whether brand lengths move from a range to named steps

**Status:** Proposed, #399. Would replace in part [0129](0129-every-optional-brand-setting-says-its-kind.md), which lets a measured setting say a least and a most, or a scale. Turns on [0024](0024-per-use-looks-are-named-steps.md)
**Waits for:** the maintainer to choose whether lengths move to steps, since that refuses brands that pass today.
**Box:** UI config and brand: base UI config

## Context

The product's base has 142 brand settings that take a length. 140 are held to a range, or to their kind alone, and 2 to a scale. 0129 allows either, so both are correct today.

A range lets a brand write any length in it, such as `--row-height: 2.3rem`. A step would let it write only a named one. Of the sample's three brands, 23 of the 25 lengths they write themselves for these settings are typed, not pointed at another setting.

## The choice

1. **Hold them to steps.** It needs new scales, such as control heights, part widths and gaps, or a way for a setting to name a step of the space scale. Every brand that types one of these lengths is then refused until it picks a step. A step moves the look, so `migrate upgrade` could rewrite only a value that equals a step, and every other one is a person's choice.
2. **Keep the range.** A brand stays free inside the floors and the range. Nothing changes for any site.
3. **Hold new settings only.** A setting added from now says a scale. Old ones keep their range.

Nothing is built, since the first choice refuses definitions that pass today.
