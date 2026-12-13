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
