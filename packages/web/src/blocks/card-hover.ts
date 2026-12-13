/** What a part of a card may do when its card is hovered or something in it has focus. A fixed list, not a look. */
export const CARD_HOVERS = ['none', 'nudge', 'action'] as const;

export type CardHover = (typeof CARD_HOVERS)[number];

/** The class for each reaction. The distance, colour and timing are brand settings, in `styles.css`. */
export const CARD_HOVER_CLASSES: Readonly<Record<CardHover, string>> = {
  none: '',
  nudge: 'ir:ir-cardhover-nudge',
  action: 'ir:ir-cardhover-action',
};
