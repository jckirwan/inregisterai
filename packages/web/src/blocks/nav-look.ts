/**
 * The look every navigation block shares. A link inside navigation is not underlined, because where it sits says it is a link.
 * The page being shown has one mark everywhere: darker, semibold, and a bar in the action colour that never rests on colour alone.
 * Each rule reaches the inner element of a block, and a selector on the navigation beats a block's own single class.
 * Every value is a brand setting.
 */

/** A quiet row for a link in a horizontal bar: ghost pill, muted at rest, filled when hovered. */
export const PILL_LINKS = [
  '[&_a]:relative [&_a]:inline-flex [&_a]:min-h-(--row-height) [&_a]:items-center [&_a]:justify-center [&_a]:rounded-ir-control [&_a]:px-ir-3',
  '[&_a]:text-ir-size-small [&_a]:font-medium [&_a]:text-ir-muted [&_a]:no-underline [&_a]:ir-motion-colour',
  '[&_a:hover]:bg-ir-highlight [&_a:hover]:text-ir-ink [&_a:focus-visible]:bg-ir-highlight [&_a:focus-visible]:text-ir-ink',
  '[&_a[aria-current=page]]:font-semibold [&_a[aria-current=page]]:text-ir-ink',
  "[&_a[aria-current=page]]:after:pointer-events-none [&_a[aria-current=page]]:after:absolute [&_a[aria-current=page]]:after:inset-x-ir-3 [&_a[aria-current=page]]:after:bottom-0 [&_a[aria-current=page]]:after:h-[max(2px,var(--rule-width))] [&_a[aria-current=page]]:after:bg-ir-action [&_a[aria-current=page]]:after:content-['']",
].join(' ');
