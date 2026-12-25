/**
 * The look every navigation block shares. A link inside navigation is not underlined, because where it sits says it is a link.
 * The page being shown has one mark everywhere: darker, semibold, and a bar in the action colour that never rests on colour alone.
 * Each rule reaches the inner element of a block, and a selector on the navigation beats a block's own single class.
 * Every value is a brand setting.
 */

/**
 * A quiet row for a link in a horizontal bar: ghost pill, muted at rest, filled when hovered. A link drawn as a button (an
 * outside-link with look button) is a button here too, such as Sign up at the end of a site's bar (issue 375).
 */
export const PILL_LINKS = 'ir:ir-pill-links';

/**
 * An item placed straight in a row of a navigation, such as the items of a site's menu (0065): a link, or a words-only button
 * that opens a box. The `ir-nav-item` rule in the stylesheet gives it the brand's `--nav-item-room` at each side, inside it so
 * a hover fill covers it, and fills a link under a pointer with `--nav-link-hover-surface`. A list of links in a navigation (a
 * breadcrumb, pagination, the links a menu opens) is not straight in a row, so it keeps the room its own look gives. It is a CSS
 * rule keyed on the navigation element, so the item never reads where it is to change what it is, and the defaults change nothing.
 */
export const NAV_ITEM = 'ir-nav-item';

/**
 * The colour of the line under a link in a navigation, as the brand sets it (0065): the brand's `--nav-link-line-colour`,
 * `currentColor` (the colour of the words) until a brand says `transparent`, which draws no line. It changes the colour of a line,
 * never whether the link has one, so it takes nothing from a look that already draws none, and running text is never reached,
 * since the rule needs a `<nav>` around the link.
 */
export const NAV_LINE = 'ir:[:where(nav)_&]:decoration-(color:--nav-link-line-colour)';
