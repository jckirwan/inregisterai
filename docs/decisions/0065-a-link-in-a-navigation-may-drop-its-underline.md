# 0065. A link in a navigation may drop its underline, through one brand setting

**Status:** Proposed, 2026-12-21, agreed by the maintainer in #283. Amends one line of [0024](0024-per-use-looks-are-named-steps.md) ("a link keeps an underline"). Builds on [0055](0055-looks-for-slotted-content-on-atoms.md) (the navigation look) and [0059](0059-a-brand-is-a-whole-look-never-one-per-part.md) and [0063](0063-a-variant-is-a-named-look-for-one-block.md) (a look is a brand setting whose default keeps today's).
**Box:** Components: atoms (link, button); UI config and brand: brand settings

## Context

0024 says a link keeps an underline, so colour alone never marks it (WCAG 1.4.1), and IR132 refuses a link whose web code never underlines it. The parity harness measured shadcn's navigation menu against ours: its links in a navigation are not underlined, and ours always are. A brand that matches shadcn there cannot, today.

The rule behind 1.4.1 is about links in a block of text, where a link sits among words that are not links and only its colour sets it apart (technique F73 fails exactly that). A link in a navigation is not in running text. A person finds it by where it sits, in a region named as a navigation, as a row or a list of links. Our own bar and side looks already draw their links without a line (0055, `nav-look.ts`), and the WCAG gate has passed them.

## Decision

- **One brand setting, `--nav-link-line-colour`.** `currentColor` (the default, the line is drawn as today) or `transparent` (no line is drawn). It reaches a link only when the link sits inside a `<nav>`, which the region block draws for `kind: navigation`, and a navigation composition (navbar, sidebar, nav-disclosure) is made of that region. The default keeps the line, so no brand has to change.
- **It sets the colour of the line, not whether there is one.** The link's own class still underlines it. A setting that set the line itself (`underline` or `none`) would also force a line onto the links that a look already draws bare, such as a breadcrumb's or a pagination's, so the default would change today's look. A colour changes nothing a look has decided, and `transparent` is the one value that draws no line.
- **Running text keeps its line, always.** A link that is not inside a `<nav>` is underlined whatever the setting says. The rich-text link, the outside link and a link in a paragraph are never reached.
- **The page being shown is never underlined in a navigation** (it already is not: `aria-current=page` drops the line, and a mark, a bar and a heavier weight say where you are).
- **How a link knows it is in a navigation: CSS keyed on the `<nav>`, not the atom reading its surroundings.** The link's class list holds a rule `:where(nav) &`. The atom reads nothing, asks nobody and changes nothing about its own role; the browser picks the rule. This was chosen over a setting the region passes down, because the region would then have to reach inside every link it holds, which is the reaching 0055 keeps to named looks only. The setting is the brand's, the key is the element the region already draws, and a link drawn outside a navigation is unchanged.
- **IR132 stays as it is, and stays sound.** It asks that the link's web code underlines it, and the link's code still does: the underline is its own class, and only a rule keyed on `<nav>` and the brand's own `transparent` hides it. No new check rule is needed. A brand that sets `transparent` is choosing a look for the navigation, as the product's own bar and side looks already do.
- **Two companion settings, in the same family (0063).** `--nav-item-room` is room at each side of a link, or a words-only button that opens a box, placed straight in a row of a `<nav>`, as the items of a site's menu are (default `0px`, today's look). A list of links in a navigation, such as a breadcrumb or pagination, keeps the room its own look gives. It sits on the item's own block, outside the link or button, so it adds to a look's room and never overrides it; a hover fill does not reach it. `--arrow-gap` and `--arrow-size` are the room between the words and the arrow of a button that opens a box, and the arrow's size (defaults the second space step and the icon size, today's look). Each is a brand setting, not a setting on a use (0059, 0063).

## Consequences

- A brand that wants shadcn's navigation sets `--nav-link-line-colour: transparent`, `--nav-item-room: 10px`, `--arrow-gap: 4px` and `--arrow-size: 12px`. A brand that sets none of them looks as before.
- The a11y gate runs every page in every brand, so a brand that turns the line off is held to the same colour floors. Colour is not the only cue in a navigation: position, list structure, hover and focus fills, and the mark on the current page.
- A link drawn inside a panel that sits in a `<nav>` (the links a nav-disclosure opens) is in the navigation too, and follows the setting. That matches a menu of pages being a navigation.
- Not covered: a link inside a `<nav>` that is really running text (a footnote in a nav region). The region is for lists of links, and the fix for such a use is to place it outside the region.
