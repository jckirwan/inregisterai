# 0057. Outlets that pick by key, one owner for a choice, and grouped sidebars

**Status:** Proposed, 2026-12-15, for the maintainer, who accepts it by merging. Builds on [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0055](0055-looks-for-slotted-content-on-atoms.md), and answers the sidebar question 0055 left open
**Box:** Components: atoms, behaviours, the block registry

## Context

Issue #174 turns the last coded selection blocks into compositions: tabs, accordion, sortable-list and sidebar. The earlier passes found what stopped each one. Four of those need a choice, not only work:

- **A slot per item.** A tab's panel and an accordion's section hold any blocks, but an `outlet` places the whole slot, and a composition can only repeat plain values. The accordion lost its blocks for that reason when it was composed.
- **One owner for a choice.** The coded tabs follow the page's `selected` and also keep their own choice. The coded sortable list follows the page's order and also keeps its own. Under 0053 a value has one owner.
- **A reset when a window opens.** The coded dialog sends `ir-first` to every tab list inside it. The overlay stack does not yet say how a window asks what it holds to reset.
- **Grouping a sidebar.** The coded sidebar takes one flat slot of headings and links and moves them into lists, each named by its heading. A look never moves or makes a block (0055), and moving a page's own nodes is what React fights.

## Decision

### An outlet picks the page's blocks for one item

- Inside an `each`, an outlet takes `pick`: `{ "outlet": "panels", "pick": "@tab.key" }`. It draws only the blocks the page placed in that slot with that key.
- The page writes `"key": "<item key>"`, in plain words, on each block it places in such a slot. Several blocks may share a key; they are drawn in the order written. Without `each`, `key` means "the item this goes with", and only in a slot a composition picks from.
- The slot keeps its own name on the card, so the shorthand and the check still know every slot. A slot named by a bind (`outlet: "@tab.key"`) was the other way; it would leave the check unable to say which slots a use may fill.
- Rules: **IR351**, a `pick` that is not a bind or reads no item of an `each` around it. **IR352**, a block placed straight in a picked slot with no plain key.
- The accordion's sections and the tab set's panels hold any blocks this way. `sections` with words alone keep working.

### A choice has one owner: the page when it gives one, else the composition

- A composition reads a choice as `{ "@props.selected": "or", "else": "@local.chosen" }`. When the page gives the setting, the page owns it and sets it from the event. When it leaves it out, the composition's local value owns it.
- The behaviour's own event reaches the page either way, so a page that wants the choice listens and gives the setting. The composition's `on` only sets its local value; it does not raise the event again.
- The same rule holds for a sortable list's order: the page's `order` when it gives one, else a local copy the list keeps from each `reorder`. A page that keeps its own list can move it with the `moved` helper.

### A window resets its tabs with `ir-first`, for now

- `select-one` answers an `ir-first` event on its tab list: the first tab is chosen, and `choose` says so. This is the event the coded dialog already sends.
- When the overlay stack defines how an opening window asks what it holds to reset (the overlays work under 0056), `select-one` follows that, and this event goes.

### A sidebar is grouped by the page, in `sidebar-group`

- A new composition, `sidebar-group`: a list of links named by the heading over it, with a `heading` word and a `rank`. A page gives the sidebar one `sidebar-group` per group. Links with no heading are a plain list.
- Nothing is moved by script, so a framework that owns the links keeps them.
- A codemod, `migrate sidebar-groups <definition>`, turns every flat sidebar into groups: a heading starts a group and keeps its words and rank, and the links after it go in. It leaves alone any use it cannot read with certainty, and names it. It was run over the sample.
- Not chosen: a `group-by-heading` behaviour (it would move page nodes into lists, which React fights); a `list` look (a look never makes structure); a picking outlet with headings in the sidebar's settings (the headings would become a list of words in content, which a codemod cannot write for every language).

### Starting by the screen, then following the person

- `disclose` takes `wide` (a screen step) and `startfolded`. When first drawn it asks once for how to start: folded or open as `startfolded` says, else open at or above `wide` and folded under it. After that it follows `open`, which the person changes. Where the screen cannot be measured, as on a server, it starts open, as the coded sidebar did.
- `disclose` takes `escape`: Escape in the open part, or on the button, asks to fold it and puts focus back on the button.
- The sidebar holds `open` as a local value, started by this.

### Looks and helpers

- `region` look `side`: headings small and quiet, links as full rows, the page being shown filled and marked down the start edge, and the brand's reveal motion when it is shown again. `stack` looks `side` and `rail`: a strip with a line down its end, only as wide as the button while its navigation is hidden; `rail` keeps the line. `list` takes `labelledby`, a handle.
- Helpers: `match` (one value when a value is the same as another, else a second), so a sidebar's `collapse` chooses its stack look; `join` (words and numbers with a space between, empty ones left out) and `moved` (a list with one item moved), for the sortable list's button names, its "Position 2 of 5" and its order.

### Tabs and the sortable list composed

A later pass of #174 built what the two still needed, and both are compositions now, with their public names. Where a setting had to change, the simplest shape that keeps 0053 was chosen:

- **The tabs' looks are on `row`.** Two looks, `tabs` (on a rule, the chosen one marked by a bar in the action colour) and `pills` (the chosen one filled), draw the buttons a row holds as quiet tabs. With a tabs look the row takes `overflow` (`wrap` or `scroll`), `numbers` (01, 02, 03 before each tab's words), and the steps `tabpadding`, `numbergap` and `numbertone`; its `gap` takes a step per screen. `face`, `case`, `tracking`, `size`, `density` and `tap` are the buttons' own settings, bound from the tabs. The check refuses a tabs setting on a row with no tabs look, and a number setting without `numbers` (IR136). `select-one` brings the chosen tab into view in a row that scrolls.
- **The tabs take a list and a picked slot.** `tabs` is a list of `{ key, label }`, and a panel's blocks are placed in `panels` with that tab's key, as `tab-set` does. `selected` is the chosen tab's key, owned by the page when given, else by the tabs. `change` still carries `selected`, the place from 1, and now also `key`, so a page that owns the choice sets it from the event.
- **The sortable list takes a list of entries.** `entries` is a list of `{ key, label }`. `order`, the keys in the order shown, is the page's when it gives it; left out, the list keeps its own as a local value. A new helper, `ordered`, shows the entries by that list of keys, a key it does not know left out and an entry not in the order after the rest. `reorder` carries the item's key, `from` and `to` counted from 1, and `order`, the keys in the new order. The coded list's `from` and `to` counted from 0, and its `order` gave places in the markup.
- **A move button names no icon.** `icon-button` takes `move` (`up` or `down`), the product's own symbol from the brand's set, as the coded list drew it. The check refuses an icon button with neither `icon` nor `move` (IR222), and one with both (IR136).
- **`reorder` drives the move buttons.** A press on a move button in an item moves it one place. The move buttons at the ends are `inert` and kept in their place, unseen, so nothing shifts. Focus stays on the button used once its item has moved, or goes to the other move button of the same item when that one is now at an end. The spoken "Position 2 of 5" is the page's own words joined by `join` into a local value an `announce` reads, so a screen reader hears it on each move.
- **A codemod.** `migrate entries <definition>` turns every sortable list given a slot of text blocks, and every set of tabs given a slot of disclosures, into a list in the page's content, in every language, and moves each disclosure's blocks into `panels` with its key. A numbered `selected` becomes that tab's key. It leaves alone, and names, any use it cannot read with certainty. It was run over the sample.
- The React and Vue checks of both moved to the `ir-page` scenario: a composition is drawn through a page. The Vue scenario now proves a list atom whose children Vue owns.
- Not kept: the brief fade of a panel a person has just chosen. A behaviour sets no look, and the panel has no look of its own to fade it. It is motion only, and nothing reads it.
- No block uses `passes` now: the dialog, the drawer and the sortable list bind their own settings to their parts. IR142 refuses a card that still writes it ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).

## Consequences

- An accordion section and a tab panel hold any blocks again, keyed by the page, and the check refuses a block that would never be drawn.
- A page that gives a choice owns it; one that does not still gets working tabs.
- The sidebar has no code of its own. Its look lives on three atoms, its folding in one behaviour, and its groups in the page.
- The tabs and the sortable list have no code of their own. Every use of either that gave a slot of blocks changes shape; the codemod does it.
- Every use of the old flat sidebar changes shape; the codemod does it.
