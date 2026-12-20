/**
 * The look every navigation block shares. A link inside navigation is not underlined, because where it sits says it is a link.
 * The page being shown has one mark everywhere: darker, semibold, and a bar in the action colour that never rests on colour alone.
 * Each rule reaches the inner element of a block, and a selector on the navigation beats a block's own single class.
 * Every value is a brand setting.
 */

/** A quiet row for a link in a horizontal bar: ghost pill, muted at rest, filled when hovered. */
export const PILL_LINKS = [
  'ir:[&_a]:relative ir:[&_a]:inline-flex ir:[&_a]:min-h-(--row-height) ir:[&_a]:items-center ir:[&_a]:justify-center ir:[&_a]:rounded-ir-control ir:[&_a]:px-ir-3',
  'ir:[&_a]:text-ir-size-small ir:[&_a]:font-medium ir:[&_a]:text-ir-muted ir:[&_a]:no-underline ir:[&_a]:ir-motion-colour',
  'ir:[&_a:hover]:bg-ir-highlight ir:[&_a:hover]:text-ir-ink ir:[&_a:focus-visible]:bg-ir-highlight ir:[&_a:focus-visible]:text-ir-ink',
  'ir:[&_a[aria-current=page]]:font-semibold ir:[&_a[aria-current=page]]:text-ir-ink',
  "ir:[&_a[aria-current=page]]:after:pointer-events-none ir:[&_a[aria-current=page]]:after:absolute ir:[&_a[aria-current=page]]:after:inset-x-ir-3 ir:[&_a[aria-current=page]]:after:bottom-0 ir:[&_a[aria-current=page]]:after:h-[max(2px,var(--rule-width))] ir:[&_a[aria-current=page]]:after:bg-ir-action ir:[&_a[aria-current=page]]:after:content-['']",
].join(' ');

/**
 * The room at each side of an item in a navigation, as the brand sets it (0065): the brand's `--nav-item-room`, read only by a
 * link or a words-only button placed straight in a row of a navigation, such as the items of a site's menu. A list of links in
 * a navigation (a breadcrumb, pagination, the links a menu opens) keeps the room its own look gives. It is a CSS rule on the
 * element the navigation region draws, so the item never reads where it is to change what it is. The room is on the item's own
 * block, not on the link or button inside it, so it adds to what a look already sets, and `0px`, the default, adds nothing.
 */
export const NAV_ROOM = 'ir:[nav>ir-row>&]:px-(--nav-item-room)';

/**
 * The colour of the line under a link in a navigation, as the brand sets it (0065): the brand's `--nav-link-line-colour`,
 * `currentColor` (the colour of the words) until a brand says `transparent`, which draws no line. It changes the colour of a line,
 * never whether the link has one, so it takes nothing from a look that already draws none, and running text is never reached,
 * since the rule needs a `<nav>` around the link.
 */
export const NAV_LINE = 'ir:[:where(nav)_&]:decoration-(color:--nav-link-line-colour)';
