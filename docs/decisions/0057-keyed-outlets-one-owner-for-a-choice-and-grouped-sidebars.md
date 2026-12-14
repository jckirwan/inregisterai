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
- The same rule holds for a sortable list's order when it is composed: the page's list when it gives one, else a local copy moved with the `moved` helper.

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

### What stays coded, and why

- **tabs** stays coded. Its looks are not on any atom: underline and pill, the chosen bar, numbered tabs, the row that scrolls and brings the chosen tab into view, and `tabpadding`, `numbergap`, `numbertone`, `face`, `case`, `tracking`, `size` and `gap` as a row look's brand steps. Its React and Vue checks would also move to the `ir-page` scenario. The behaviour pieces (one owner, reset, held pictures, panels of any blocks) are built and proved on `tab-set`.
- **sortable-list** stays coded. It needs an up and down setting on `icon-button` (no typed icon names), edge buttons that stay in place but go inert, focus kept on the button used after its row moves, spoken words from `announce` set on each move, and its React and Vue checks moved to the `ir-page` scenario. Its public words would move from a slot of blocks to a list of entries with labels, with a codemod. `join` and `moved` are built for it.
- `passes` and IR142 stay while dialog, drawer, lightbox and sortable-list use them.

## Consequences

- An accordion section and a tab panel hold any blocks again, keyed by the page, and the check refuses a block that would never be drawn.
- A page that gives a choice owns it; one that does not still gets working tabs.
- The sidebar has no code of its own. Its look lives on three atoms, its folding in one behaviour, and its groups in the page.
- Every use of the old flat sidebar changes shape; the codemod does it.
