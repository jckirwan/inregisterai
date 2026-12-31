# 0020. Any label can carry an icon

**Status:** Accepted, 2026-12-12. Widened by [0174](0174-controls-do-form-duties-share-a-track-and-take-a-size.md): an icon may also stand above its words.
**Box:** Components: atoms, block registry; UI config and brand: assets registry

## Context

Icons can be registered ([0015](0015-agnostic-icon-atom.md)), but almost no block can show one beside its words. A link, a button, a tab, a menu item, a breadcrumb and a sidebar entry draw only text. Only `icon-button` shows an icon, and then it shows nothing else. So "Home" with a house, a tab with a symbol, or a sidebar folded to a strip of icons cannot be built, which fails the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)).

Adding an `icon` prop to blocks one at a time would give each block its own name and its own rules.

## Decision

- **An icon belongs to a text slot, not to a block.** A card's text slot opts in once with `"icon": true`, and every block with that slot can then show an icon beside its words. A page writes `"icon": "home"` beside the slot's words. A block with more than one text slot names which one: `"<slot>Icon"`.
- **Which slots opt in:** short words a person sees, such as labels, titles, tab and menu items, badges, tags and the labels of choices.
- **Which do not:** words only a screen reader hears (hidden text, announcements), long prose (rich text, quotes; an icon inside prose uses the Icon atom inline), input values, placeholders and image descriptions.
- **Icons never go inside words.** A words file never holds an icon code. Icons are not language, and a translator must not carry them.
- **Spoken by default as the words.** With words shown, the icon is hidden from screen readers. `show: icon-only` hides the words visually, but the words stay required and are still spoken. A button showing only an icon is a `button` with `show: icon-only`; `icon-button` stays as its alias.
- **It follows the text.** The icon takes the size and colour of the words beside it. Changing that is a brand setting, never a value on one use ([0015](0015-agnostic-icon-atom.md)).
- **Placement is `start` or `end`.** The brand sets the default for each role, such as a chevron at the end of a menu trigger.
- **Containers may fold to icons.** A container that folds, such as the sidebar's `rail`, switches its items to icon-only and keeps their words spoken.
- **Right-to-left.** An icon set marks the icons that mirror (arrows, back, forward), and they flip in a right-to-left language.
- **The check refuses** an icon name the brand's sets do not have, an icon on a slot that has not opted in, and icon-only use without words.
- **One renderer.** The web blocks draw slot icons through one shared helper in the base block, so every block behaves the same.

## Consequences

- Navigation, buttons and choices can match real designs with icons, and the sidebar's rail has something to show.
- Accessibility rules for icons live in one place instead of in each block.
- `icon-button` becomes a shorthand, not a separate design.
- Cards that opt in, the check rules and the shared helper are the work; it is tracked in #36.
