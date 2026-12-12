# 0022. Blocks and frameworks that own the DOM

**Status:** Accepted, 2026-12-13 (by recommendation; the maintainer confirms at review). Built in #35.
**Box:** Components: atoms, block registry.

## Context

[0016](0016-html-first-and-agnostic.md) says a block must work in any stack. React, Vue and Svelte keep their own picture of the page and change it by adding, removing and moving the children of an element. Three things in the blocks go against that picture ([#35](https://github.com/jckirwan/inregisterai/issues/35)):

1. **Blocks with a slot move their children.** `wrap()` in `packages/web/src/blocks/base.ts` makes one real element (`ul`, `form`, `fieldset`, `figure`, `dl`) and moves every child into it. `tabs`, `breadcrumb` and `alert` do the same by hand. The framework still thinks the children belong to the block's own element. When it later adds or removes one, the child lands in the wrong place or the framework throws (`tabs` throws `NotFoundError` when a tab is removed). (2.1)
2. **Blocks paint with `classList` on the host.** A framework that sets `className` on the element replaces the block's classes on its next render, and the block loses its look. (2.2)
3. **Blocks keep state the page cannot set.** Tab selection, a field's value and a disclosure's open state are set at the first draw. They cannot be set from outside afterwards, and `tabs` raises no change event. This overlaps [#23](https://github.com/jckirwan/inregisterai/issues/23). (2.6)

Also in this group is 2.11: `toggle-button` and `radio` hold only a text label, so a page cannot put an icon or other blocks in one. That is a content question, and it follows from whichever route is chosen.

The smaller problems in the same issue (row and stack sizing, `navigate`, forwarded `aria-*`, image events, word keys, alert roles) did not depend on this choice and were fixed first.

## Options

### A. Shadow DOM with `<slot>`

Each block with a slot attaches a shadow root, draws its real element inside it, and puts a `<slot>` where the children go. The children stay where the framework put them, in the light DOM, and the browser shows them in the slot.

- Fixes 2.1 fully: the block never touches the children.
- Fixes 2.2 for the inner look: classes go on elements inside the shadow root.
- Costs:
  - The page's stylesheet does not reach into the shadow root. The `ir-` utility classes come from one stylesheet, so each root needs that sheet adopted (`adoptedStyleSheets`), which is a size and a first-paint cost on every block.
  - A `<ul>` in a shadow root with `<li>` children in the light DOM is not a list to assistive technology: the `li` and `ul` are in different trees, and some screen readers lose the count and the role. `form` and `fieldset` break the same way: a native form does not own controls across the boundary, and labels cannot point across it with `for` or `aria-labelledby`. This is the failure [0017](0017-accessibility-proved-by-tests.md) exists to prevent.
  - HTML first ([0016](0016-html-first-and-agnostic.md)) is weakened: a server-drawn page needs declarative shadow DOM, which not every stack handles.

### B. Observe and mirror

Keep the light DOM. The block draws its real element once and stays out of the children afterwards. It does not move the children the framework owns. It watches them (`MutationObserver`) and mirrors what it needs onto them or onto its real element.

- Keeps native semantics: the `ul`, `form` and `fieldset` are real elements in one tree, so labels, counts and roles work.
- No stylesheet cost, and server output stays plain HTML.
- Costs:
  - A block cannot sit between its host and children the framework owns. So it either is the element that holds them (the host takes the role, for example `role="list"` on the host with `role="listitem"` on each child, as ARIA allows) or it asks the page for exactly one stable child.
  - Mirroring wrappers, such as an `li` around each item, makes a second tree the framework does not know about. A framework that removes the item leaves the wrapper behind unless the block cleans it up on every change.
  - More code in every block with a slot, and each needs its own test against a real framework.

### C. A contract per block

Say in each card what a framework may do to the block's children, and make the code match the claim. This is the per-block `children` setting. It works with either A or B:

| Value | Meaning | What the page may do |
|---|---|---|
| `stable` | The block takes its children once, when it first draws, and never again. | Give it a fixed set of children. Do not add or remove any. Change what is inside them freely. |
| `keyed` | The block builds a wrapper per child. | Add, remove and reorder children, if every child has a stable key (`key` in React, `:key` in Vue). The block removes the wrapper of a child that left. |
| `free` | The block never moves or wraps its children. | Do anything. |

`combobox` and `select` are `free` too, but they add their own nodes (a list and a chevron) to the host beside the page's children. The page's children are never moved.

The card carries `"children": "stable" | "keyed" | "free"`. The check refuses a card with a slot and no value. The reference lists it, one line per block.

## Recommendation

**Choose B, with the `children` contract from C, in three steps.**

1. **Make as many blocks `free` as the platform allows.** Use ARIA roles on the host where a native element is not needed: a list is `role="list"` on the block with `role="listitem"` set on each child in place. Nothing moves, so a framework can add, remove and reorder. This covers `list`, `term-list`, `breadcrumb`, `pagination` and the tab list of `tabs`.
2. **Mark the blocks that need a real element as `stable`.** `form`, `field-group`, `dialog`, `drawer`, `popover`, `disclosure`, `region`, `figure` and `menu` need the native element for what it does (submission, focus trapping, `details` toggling). They take exactly one never-changing child and hold it. The card says so, and the docs show the one-child pattern for React and Vue. A block that must wrap each item and cannot be `free` is `keyed`.
3. **Paint on an inner element or on `data-ir-*` attributes, never the host's `class`.** Classes move to the real element the block draws. For a block with no inner element, the look is chosen by attributes the stylesheet reads, which a framework does not replace when it sets `className`.

Controlled state (2.6) follows the same line: `value`, `selected` and `open` become reflected settings, and each block that holds state raises `change` on every change, so the page can follow the block and set it back.

Why not A: it is the cleanest in code and the worst for the people [0017](0017-accessibility-proved-by-tests.md) protects. Native list, form and fieldset semantics are the reason for HTML first, and a shadow boundary breaks them in ways axe does not always see. It also adds a stylesheet to every block and weakens server-drawn pages. A stays open as a free choice for a block that is purely visual and has no native semantics to lose (`band`, `card`).

## What follows if this is accepted

- Cards gain `children`. The check gains a rule for it (a code in the structure area), a mistake file and a line in `docs/troubleshooting.md`.
- Each block is changed, tested and marked in small pull requests, starting with `tabs`, the one that throws.
- A React test app in CI adds, removes, reorders and re-renders the children of every block in a real browser. This is the acceptance of #35.
- 2.11 is decided with it: `toggle-button` and `radio` take a slot like the one an icon button uses for its icon ([0020](0020-any-label-can-carry-an-icon.md)), instead of growing a second kind of label.

## What follows if it is not

The blocks keep working in plain HTML and in apps that draw once. A framework app has to wrap each block in a component that draws it once and never updates its children, which is what the first users do now.

## What was built, and the small choices made

- **`keyed` means the block keeps each child where the page put it.** A block that moves a child out of its parent cannot be keyed, because the framework later asks the old parent to remove it. So `keyed` is only for a block that builds its own parts beside the children. Only `tabs` is keyed: it hides each `disclosure` in place and builds the tab and panel next to it.
- **`list`, `term-list`, `breadcrumb`, `pagination` are `free`.** `list` is `role="list"` with `role="listitem"` on each child. `term-list` marks names `term` and values `definition` and pairs them with a flex order. `breadcrumb` and `pagination` are themselves the navigation, so they no longer hold a list: a screen reader loses the item count, and keeps the landmark and its name. The chevrons of a breadcrumb are the block's own nodes between the links.
- **`form`, `field-group`, `figure`, `region`, `dialog`, `drawer`, `popover`, `menu`, `disclosure`, `alert`, `navbar`, `sidebar`, `table`, `toggle-button` and `radio` are `stable`.** The ones that guard (all but `alert`, `navbar`, `sidebar` and `table`, which take late children on their next draw) say once in the console when a child is added later.
- **Paint puts the block's classes back.** The block watches its own `class` attribute and adds back any class it painted that a framework removed. This was chosen over `data-ir-*` attributes and a stylesheet change because it needs no new CSS and holds for every block.
- **`selected` on `tabs` is counted from 1**, like `current` on `pagination`.
- **A person's change is written back to the setting** (`tabs` `selected`, `disclosure` `open`), then raised as `change`. A page that sets the setting from outside raises no event.
- **`toggle-button` and `radio` get a `content` slot**, a slot of blocks after the words. An icon beside the words of any label is the separate work of [0020](0020-any-label-can-carry-an-icon.md).
- **The check code is IR134.**
