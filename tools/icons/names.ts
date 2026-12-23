/**
 * The names the icon sets answer to.
 *
 * Shared names are the base set's own names (Lucide). `OLD_NAMES` keeps the names the blocks used before icon sets
 * existed, so every page written with them still draws. `MATERIAL` says which Material Symbol stands for each shared
 * name; only these are put in the sample's Material set.
 */
export const OLD_NAMES: Readonly<Record<string, string>> = {
  add: 'plus',
  close: 'x',
  next: 'chevron-right',
  back: 'chevron-left',
  up: 'chevron-up',
  down: 'chevron-down',
  person: 'user',
  warning: 'triangle-exclamation-point',
};

export const MATERIAL: Readonly<Record<string, string>> = {
  x: 'close',
  plus: 'add',
  minus: 'remove',
  check: 'check',
  search: 'search',
  menu: 'menu',
  'chevron-right': 'chevron_right',
  'chevron-left': 'chevron_left',
  'chevron-up': 'keyboard_arrow_up',
  'chevron-down': 'keyboard_arrow_down',
  'arrow-right': 'arrow_forward',
  'arrow-left': 'arrow_back',
  'arrow-up': 'arrow_upward',
  'arrow-down': 'arrow_downward',
  user: 'person',
  users: 'group',
  'user-plus': 'person_add',
  info: 'info',
  'triangle-exclamation-point': 'warning',
  star: 'star',
  'zoom-in': 'zoom_in',
  heart: 'favorite',
  house: 'home',
  settings: 'settings',
  bell: 'notifications',
  mail: 'mail',
  phone: 'call',
  calendar: 'calendar_today',
  clock: 'schedule',
  'trash': 'delete',
  pencil: 'edit',
  copy: 'content_copy',
  download: 'download',
  upload: 'upload',
  'share-2': 'share',
  link: 'link',
  'external-link': 'open_in_new',
  eye: 'visibility',
  'eye-off': 'visibility_off',
  lock: 'lock',
  'lock-open': 'lock_open',
  'log-in': 'login',
  'log-out': 'logout',
  'shopping-cart': 'shopping_cart',
  'credit-card': 'credit_card',
  funnel: 'filter_alt',
  ellipsis: 'more_horiz',
  'ellipsis-vertical': 'more_vert',
  'refresh-cw': 'refresh',
  'circle-check': 'check_circle',
  'circle-x': 'cancel',
  'circle-question-mark': 'help',
  'map-pin': 'location_on',
  globe: 'language',
  image: 'image',
  file: 'description',
  folder: 'folder',
  'message-square': 'chat',
  send: 'send',
  bookmark: 'bookmark',
  'thumbs-up': 'thumb_up',
  'thumbs-down': 'thumb_down',
  play: 'play_arrow',
  pause: 'pause',
  'volume-2': 'volume_up',
  sun: 'light_mode',
  moon: 'dark_mode',
  'sliders-horizontal': 'tune',
  list: 'list',
  'layout-grid': 'grid_view',
};

/** Shared names that point along the reading direction, so they turn round in a language that reads the other way. */
export const FLIP = ['chevron-right', 'chevron-left', 'arrow-right', 'arrow-left'] as const;

/**
 * Symbols with a filled form too, for a state shown by shape, such as a pressed star (issue 368). Each is added to both sets
 * as `<name>-filled`: Lucide's drawing filled, and Material's own filled symbol.
 */
export const FILLED: readonly string[] = ['star', 'thumbs-down'];
