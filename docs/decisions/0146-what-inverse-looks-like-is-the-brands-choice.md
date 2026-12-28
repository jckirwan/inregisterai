# 0146. What inverse looks like is the brand's choice

**Status:** Accepted, 2026-12-29, #428. Replaces the part of [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) that fixes an inverse panel's words to `--color-surface`. Adds a warning to [0130](0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md)
**Box:** UI config and brand: base UI config (one optional setting, its floors, one warning)

## Context

A brand could set the fill of an inverse panel, and not its words. They were always the page's surface colour. On a dark side that colour is dark, so the floor of 4.5 pushed the panel to be light. Every dark side got a pale slab in the middle of a dark page, and nothing a brand could write changed it.

The check said nothing. Dark words on a light panel read well, so every floor passed.

The sample's own band went round this with raw colours that no floor covered.

## Decision

- **One optional brand setting, `--inverse-text`:** the words of an inverse panel, and every edge, field, tick and badge drawn on it. The default is `--color-surface`, so a brand that does not set it draws as before.
- **The floors of the panel are measured against it.** It must reach 4.5 on `--inverse-panel`, on `--inverse-raised` and on the fill of the current navigation item. The defaults of `--inverse-accent` and `--inverse-button-surface` follow it.
- **A dark side says what inverse is there.** A deep panel with light words, or the page turned round, are both allowed.
- **The check warns when nobody chose (IR547).** It is said of a dark side that does not write a large fill itself, when that fill comes out light. Large fills are `--inverse-panel`, `--inverse-raised`, and each wash that a page or composition fills a `stack` with. Light means lighter than the page, and nearer in contrast to the page's words than to the page.
- **Writing the setting is the answer, whatever its colour.** A brand that wants the light panel writes `--inverse-panel: var(--color-text);` in its dark side, and is not warned again. A card that follows its panel is told of once, with the panel.
- **On paper nothing changes.** The panel prints in ink with the paper's colour for its words.

## Options weighed

- **The product picks a step of emphasis for a dark side.** One look for every brand, and no brand could turn it down.
- **Warn on every light fill in a dark side.** A brand that wants one would be warned for ever, and people learn to skip a warning like that.
- **Refuse it.** It is a matter of looks. Everything on the panel can be read.

## Consequences

- A definition with a dark side that does not set `--inverse-panel` gets a new warning, and still passes. `migrate upgrade` leaves it: only the brand knows which look it wants.
- An inverse panel inside another dark area now always draws the pair the floors hold. Before, a drawer in a filled section could take its words from that section.
- The words under a pointer on a toggle button are now measured on the solid wash too. The button's own fill is no longer measured for it, since only the sample's strong band drew that pair.
- The sample's band has no raw colours left. Strong is the solid wash and inverse is the inverse panel. Brands `b` and `c` set `--wash-solid` to their button's fill, and draw as before.
- The check does not see a wash that comes from a value, or one that a coded block of your own draws.
