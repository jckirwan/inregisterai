# 0039. Settings that go together are written on the card, and a button's size is the size of its words

**Status:** Accepted, 2026-12-13, by the maintainer. Changed by [0212](0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md) and by [0196](0196-buttons-links-tags-and-marks.md).
**Box:** Components: atoms (link, outside-link, button), block registry (the card format, the check)

## Context

Rebuilding a real content-driven site from its rendered page, under the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)) with steps only ([0024](0024-per-use-looks-are-named-steps.md)), left gaps in links and buttons ([#126](https://github.com/jckirwan/inregisterai/issues/126)): an outside link could not carry an icon or a button's emphasis, could not cover its card, and could not be an icon alone; a button could not take a size or a face, a text button could not be short, and a button's icon could not react to its card.

Each gap is a new setting. New settings bring new ways to combine them badly: emphasis on a link drawn as a link, an icon place with no icon, words hidden with no icon to show, the action colour painted over a button. The rule is that the right way is the easiest path and drift cannot happen, so a combination that does nothing, or fights, must be refused at the door, not left to draw something odd.

A button also had a clash of names. Its `size` was its density until 0024 moved that to `density`, and `size: small` was kept as an old name of `density: compact` for one release. Every other block that holds words uses `size` for the size of its words. No release has shipped since 0024.

## Decision

- **A card says which of its settings go together.** A card may have `together`, a list of rules `{ "if", "needs", "refuses", "why" }`. When `if` is given on one use, `needs` must be given too and `refuses` must not be. Each names a setting (`"icon"`, met when given any value), one setting and its value (`{ "look": "button" }`, met only when given that value), or one setting and a list of values (`{ "grow": ["first", "last"] }`, met by any of them). A word of the card counts as a setting, named alone. A setting left out has no value, and a yes or no setting given `false` counts as left out. A bound value the rule must know is passed over until the page runs.
- **The check refuses a use that breaks a rule** (IR136), with the card's `why` in the message and the setting to add or take off in the fix. It also refuses a rule that names a setting or a value the card does not have, has neither `needs` nor `refuses`, or has no `why`, so a rule can never quietly hold nothing.
- **One mechanism, one place to look.** `together` is the only way the check knows that settings on one use need each other or fight. There is no list of pairs in the check's code, and every such rule raises the one code, IR136. The `density` and `tap` clash of [0038](0038-a-tap-size-for-one-use.md) is a `together` rule (`density` refuses `tap`) on button, icon-button, toggle-button, text-field, select, tabs and segmented. Later records add rules to cards ([0040](0040-layout-steps-per-screen-and-motion-on-view.md), [0041](0041-a-surface-for-one-use-and-settings-that-fight.md)); they do not add another mechanism. A node's own fields (`otherwise`, `enterOn`, `stagger`) are on no card, so their rules are written once in the check in the same `together` shape and raise the same code.
- **The block's code is safe on its own.** A block drawn without the check (a site's own JSX) ignores a setting whose partner is missing: emphasis on the link look draws a plain link, icon-only with no icon shows the words, the action colour is not painted over a button.
- **The first rules:** `iconplace` needs `icon` on link, outside-link and button; on outside-link `emphasis` needs `look: button`, `show: icon-only` needs `icon`, and `cardhover: action` cannot go with `look: button`; on button `cardhover: nudge` needs `icon`.
- **A button's `size` is the size of its words,** a step of the size scale, as on every other block that holds words. `face` is a step of the face scale. Without them a button keeps the brand's button size and face. The old `size: small` is retired early, because no release has shipped since 0024 and one name should have one meaning. `size: regular`, which is no size step, still warns as the old density (IR131) and the formatter rewrites it.
- **A text button follows its density.** With no density, or the regular one, it keeps the tap height. At the compact density it has no padding above and below, so it is the brand's compact height (at least 24px, IR512) and no taller.
- **A button's icon may react to its card,** with `cardhover: nudge`. Only the icon moves, by the brand's nudge and timing, and it stays still for a person who asked for less motion.
- **An outside link gains what a link has:** `icon`, `iconplace`, `cover` and `cardhover`, and `emphasis` on the button look. `show: icon-only` hides the words from the eye and keeps them as the link's spoken name; the words stay required, and the link stays at least the brand's tap size each way.

## Options weighed

- **A rule per pair in the check's code.** This is how 0038 first held `density` and `tap`. Quick for one pair, but each block's rules would live in the check instead of on the card, an AI tool reading the card could not see them, and a company's own block could not have any.
- **A schema with `dependentRequired` and `if`/`then`.** Standard, but it cannot say why, its messages are not plain, and the shorthand would have to carry JSON Schema keywords.
- **A new name for a button's word size,** keeping `size: small` as the old density. It avoids a change of meaning, but leaves one block where `size` means something else, the trap an AI tool falls into first.

## Consequences

- Any block, including a company's own, can state its settings that go together, and the check holds every use to them. The block reference lists them.
- `size: small` on a button now draws small words. A definition that still had the old meaning would change look; the sample and the demo apps had none.
- Supersedes the line of 0024 "The old `size: small` maps to compact" for button only. icon-button keeps the old name for its one release.
