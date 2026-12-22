# 0059. A brand is a whole look, never one per part

**Status:** Proposed, 2026-12-15, for the maintainer, who accepts it by merging. Builds on [0007](0007-brand-is-a-setting.md) and [0024](0024-per-use-looks-are-named-steps.md). Built for #121
**Box:** UI config and brand: base UI config, UI config registry; Components: atoms (`brand-section`)

## Context

An AI tool rebuilding a real site to the pixel-perfect bar made 20 brands. Each was a copy of the site's palette with a few settings changed, named for one part of the page: a chip, a pill, the tabs, a modal. It then wrapped each part in `brand-section` with that part's brand. The check passed.

That is a hand-written stylesheet per component with extra steps, which is what this product exists to stop ([0002](0002-not-a-component-library.md)). 0007 says a block never carries a brand of its own. 0024 says a look on one use is a named step from the brand. Neither said that a brand may not be made for one part, so the check had nothing to hold.

The check cannot know which brands a site lets a person choose: that happens while the site runs. It can see two things. Which brands a page or a composition puts a part in, through `brand-section`. And how far each brand is from the others.

## Options weighed

- **Count the brands.** A cap on how many brands a definition has. Against: a company with many customers has many real brands, and a cap says nothing about how a brand is used.
- **Refuse a brand only `brand-section` uses.** Against: the check cannot see a brand chosen at the root, so every brand shown beside another (the sample's own landing page) would look the same as a per-part one.
- **Refuse a brand that is almost a copy of another.** Against on its own: a customer's brand that changes only the action colour and the logo is a real, whole brand, chosen for a whole site.
- **A brand that `brand-section` puts a part in, and that is almost a copy of another brand (chosen).** A whole brand shown beside another is far from it. A brand made to restyle one part is a copy with a few changes. A near copy chosen for a whole site never meets `brand-section`, so it is left alone.

## Decision

- **A brand is a whole look a site or a customer chooses.** It is never a way to restyle one part of a page. A look for one part is a named step on the block (0024). A look no step can give is a gap to record, as a rebuild records its gaps ([migrating](../migrating.md)), never a brand.
- **`brand-section` is for showing or switching a whole brand**, such as a page that shows each brand side by side, or a part a customer has chosen to see in their own brand.
- **IR240, a warning:** a `brand-section` names a brand that differs from another brand in fewer than one in ten of its settings. It is said once for each such brand, at its first use, naming the nearest brand and how many settings differ. The fix points to the block's own settings and steps, or to recording the gap.
- **One in ten** is the line because a whole look changes colour, type and shape together. The sample's three brands each differ from the others in more than four in ten of their settings. A brand made to restyle a chip changes two or three.
- **Which of two near copies is the copy.** The one listed later in `inregister.json`. The default brand is never the copy, since it is the site's own look. So the sample's landing page, which puts parts in brand `a`, is never said because of a copy of `a` made later.
- A `brand` bound to a value is passed over by IR240: what it names is known only while the site runs.
- **IR241, a warning (added for #360):** four or more brands are near copies of one brand and bring no colour, typeface, icon set or picture of their own. It reads the list of brands alone, so it does not matter how a page names them, and it is said once for each brand so copied. "Near" is the same one in ten; a copy of a copy counts as a copy of the first. "Of its own" means a colour written out that the other brand does not have, another heading, body or code typeface, another icon set, or a picture drawn for it. A light and dark pair and a customer's brand with its own colour bring something of their own. Four is the line so that a dense, a large and a calm look beside the site's own, which change none of those, still pass.

## Consequences

- The case in #121 is said by the check, with a fix an AI tool can act on in the same turn.
- A near copy chosen for a whole site, such as a customer's brand with its own action colour, is not touched.
- A site with four or more looks that change only sizes or spacing is warned too. It is a warning, so nothing is refused.
- A brand made per part that brings a new colour, or fewer than four of them named only by a bound value, is not caught.
- A brand made per part that changes more than one in ten settings is not caught. The docs ([brands](../brands.md), [migrating](../migrating.md)) say plainly that a brand is never per part, and the architecture review holds the rest.
- Open, for the maintainer: whether IR240 should become an error, and whether the line should be a share of the settings or a fixed number.
