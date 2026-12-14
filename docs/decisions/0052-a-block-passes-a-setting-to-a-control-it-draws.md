# 0052. A block passes a setting to a control it draws itself

**Status:** Accepted, 2026-12-14, by the maintainer (built in #164, closing #163). Extends [0038](0038-a-tap-size-for-one-use.md) and [0024](0024-per-use-looks-are-named-steps.md). Its `passes` field is retired by [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md): every block that drew a control of its own is a composition, and IR142 now refuses a card that still writes `passes`
**Box:** Components: atoms, block registry (cards, and the check's block rules); the drift scanner (its InRegisterAi preset)

## Context

[0038](0038-a-tap-size-for-one-use.md) lets one use of a pressed block take a `tap` step, and a block made of others passes that step to every control inside it. That works for a menu or tabs, where every control inside belongs to the block.

It does not work for a block that holds page content and also draws a control of its own: the close button of a dialog or a drawer, the menu button of a navbar, the fold button of a sidebar, the move buttons of a sortable list, the button of a popover. A `tap` on the dialog would also resize the buttons the page puts in its body. So the page had no way to size the one control the block draws, short of changing the brand's tap size for everything.

A test of an AI agent maintaining a site showed what happens then. Asked to make a dialog's close button easier to tap, it restyled `ir-dialog ir-close-button` from host CSS. When the scanner blocked that, it added an allow entry with the true reason that a dialog gives no way to set its own close button. The right way was missing, so the agent took the escape hatch.

## Decision

- **A setting named for the control.** A block that holds page content and draws a control of its own takes a setting for that control alone, named for the control and the setting it sets, as `closelabel` and `togglelabel` already are: `closetap` on dialog and drawer, `toggletap` on navbar and sidebar, `movetap` on sortable-list, `buttontap` on popover.
- **Same scale, same rules.** Each takes the scale of the setting it sets (`scale:tap` here), so the values are the steps a brand has (compact, roomy and any step the site adds), never a size. IR105 and IR125 refuse anything else, and the names join the tap scale's `owns` (IR126).
- **The card says where it goes.** A new optional card field, `passes`, maps the setting to the block and setting it reaches: `"passes": { "closetap": "close-button.tap" }`, or a list when one setting reaches several. The check holds each entry (IR142): the setting is on the card, the target block is in `madeFrom`, it takes that setting, and both use the same scale.
- **A block with no page content inside takes `tap` itself.** Lightbox (its open and close buttons) and tag (its remove button) have no page controls inside to protect, so 0038's plain `tap` is enough. The check refuses `tap` on a tag with no remove button (IR136).
- **One way to hand it on.** Block code passes the value with one helper, `passSetting`, so every block does it the same way.
- **The scanner names it.** The scanner core takes a plain map of which block draws which (`overrides.parts`), with no InRegisterAi imports. The InRegisterAi preset builds the map from `passes`, so a host rule such as `ir-dialog ir-close-button { --tap-min: 44px }` is told to set `closetap` on the dialog use.

## Consequences

- A site can size the one control a block draws without host CSS, and without changing the brand or the block.
- `passes` is general. A later setting that must reach a control a block draws (a label, an icon size) uses the same field, the same check and the same scanner hint, by its own record only if it needs a new rule.
- The WCAG gate checks, in every brand, that each such control reaches the roomy step when set, and that a page button inside a dialog with `closetap` keeps the brand's tap size.
- Left open, each for its own decision: a tag's remove button keeps a fixed 24px when no step is set (reading the brand's tap size would grow every removable tag); menu rows read `--row-height`, as 0038 already notes; a utility class that reaches inside a block (`[&_ir-close-button]:p-2`) is found by the scanner, but its fix does not yet name the outer setting.
