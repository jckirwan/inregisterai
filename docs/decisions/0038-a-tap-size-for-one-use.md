# 0038. A tap size for one use is a step, held to the same floor

**Status:** Accepted, 2026-12-13, by the maintainer. Extends [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md) and [0024](0024-per-use-looks-are-named-steps.md)
**Box:** Components: atoms, block registry (the `tap` setting on pressed blocks); UI config and brand: base UI config (the `tap` scale and its settings)

## Context

[0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md) made `--tap-min` a brand setting: one size for everything a person presses, at or above the WCAG 2.2 AA floor of 24px. That is the right common case. But some designs need a different size on one use: a dense row of small buttons in a table, or one large button a person must not miss. Today the only ways are to change the brand's size for every control, or to change a block.

[0024](0024-per-use-looks-are-named-steps.md) says a look set on one use is a named step from a brand scale, never a value. The maintainer decided the brand's tap size stays the common case, and a special case gets an override on the one use of a block, written in the page, composition or block JSON.

## Decision

- **A `tap` scale in the base scales**, with the steps `compact` and `roomy`. Each step reads a brand setting, `--tap-compact` and `--tap-roomy`, optional with defaults of 32px and 56px. The step names are the same in every brand; each brand may give each its own value. A customer may add a step, and every brand must then set it (IR501), as 0024 allows for any scale.
- **The floor is the same as for `--tap-min`.** No step may be under 24px in any brand, and a step written so the check cannot read it (a `calc()`) is refused (IR512). The steps must not shrink as they go up (IR510). The floor lives in the check, so no definition can lower it.
- **Every block that is pressed takes an optional `tap` step**, written `"tap?": "scale:tap"` on its card: the blocks that read `--tap-min` today, and the blocks made of them (tabs, menu, segmented, pagination, combobox). A step not on the scale is refused (IR105), and a typed-in size is refused (IR125).
- **Unset, nothing changes.** A use with no `tap` reads the brand's `--tap-min`.
- **The step re-scopes `--tap-min`.** The web output writes one class per step, `.ir-tap-roomy{--tap-min:var(--tap-roomy)}`, and the block puts it on its own element. Everything the block draws that reads `--tap-min` follows, so no block's code changes beyond naming the setting, and a block made of others passes the step to every control inside it. The block puts the class back when a framework sets `className`.
- **`density` stays.** It sets how tall a control is drawn. `tap` sets the least size of the target. They are separate settings.
- **Not both on one use.** `density` and `tap` both set a least height on the same control, so with both set the order of the CSS would decide which one shows, and that is not deterministic. The maintainer decided the check refuses a use that sets both (IR136), with a message saying to keep one. The refusal is a `together` rule (`density` refuses `tap`) on each card that takes both, the one way a card states settings that fight on one use ([0039](0039-settings-that-go-together-and-a-button-size-of-words.md)).

## Consequences

- A design with one small row or one large button can be matched with no change to the brand or the blocks.
- Every brand gains two settings, both optional with defaults, so no brand file has to change.
- The WCAG gate measures a compact and a roomy button in every brand, and again with other values for the steps, so a fixed size would show. Its run at 24px still forces `--tap-min` on every element, so a step is held to the floor there too.
- Menu items, nav links and other rows read `--row-height`, not `--tap-min`, so a `tap` step on a menu changes its button, not its rows. If rows need their own steps, that is a new setting on a scale, by its own record.
