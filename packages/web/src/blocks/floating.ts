/**
 * The look of one row of a list, shared by a button drawn as a row. The box that opened beside something and closed again,
 * once shared by the popover, the menu and the combobox, went with them: each is a composition now (0053), its box an atom with
 * the anchor-position behaviour and its look a brand setting on that atom, such as the `menu` and `options` looks of a stack.
 */

/**
 * One row of a list: a menu item or a choice. Full width, with a soft fill under it when it is hovered or active.
 * The fill is a brand setting, and the keyboard ring is drawn inside the row so a scrolling list never clips it.
 */
export const ROW_LOOK =
  'ir:ir-focus-inset ir:flex ir:min-h-(--row-height) ir:w-full ir:cursor-pointer ir:items-center ir:gap-ir-2 ir:rounded-ir-control ir:border-0 ir:bg-transparent ir:px-ir-2 ir:py-ir-1 ir:text-start ir:font-ir-body ir:text-ir-size-small ir:font-normal ir:normal-case ir:tracking-normal ir:text-ir-ink ir:no-underline ir:shadow-none ir:hover:bg-ir-highlight ir:focus-visible:bg-ir-highlight';

/** A tooltip's note, and the reason a disabled icon button shows on request (0103): the brand's tip surface, words, size and room. */
export const TIP_LOOK =
  'ir-tip-note ir:ir-motion-overlay ir:ir-tip-arrow ir:m-0 ir:w-max ir:max-w-[min(var(--tip-width-max),calc(100vw-var(--space-4)*2))] ir:border-0 ir:bg-(--tip-surface) ir:text-(--tip-text) ir:[&_*]:text-(--tip-text) ir:text-(length:--tip-size) ir:font-(weight:--tip-weight) ir:leading-(--tip-leading) ir:[&_*]:text-(length:--tip-size)! ir:[&_*:not([class*=ir-weight-],[class*=ir-weight-]_*)]:font-(weight:--tip-weight)! ir:[&_*]:leading-(--tip-leading)! ir:px-(--tip-padding-inline) ir:py-(--tip-padding-block)';
