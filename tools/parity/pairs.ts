/**
 * What `bun run parity` measures: one small page for each library component a recipe matches, drawn twice. The library's own
 * is in `reference/`, under the same name. This one is ours, in the definition's shorthand, with the recipe a site registers.
 *
 * Both draw the same words, which are here once. In `ours`, `#key` is one of the page's words. A page of ours may name only
 * steps, variants and settings, as any page may: what a look needs beyond that is a gap, and the figure shows it.
 */
export type Library = 'shadcn' | 'mui' | 'mui-x';
export type Press = 'press' | 'type' | 'tick' | 'radio' | 'select' | 'window' | 'menu' | 'hover' | 'note' | 'tabs' | 'sections' | 'links';

export interface Pair {
  readonly library: Library;
  /** The keys pressed on both sides (`keys.ts`). */
  readonly press: Press;
  /** How the thing opens, for a second picture with it open. */
  readonly opens?: 'press' | 'hover';
  readonly words: Readonly<Record<string, string>>;
  readonly ours: readonly unknown[];
  /** Lists the page reads as content: rows, sections, tabs. */
  readonly lists?: { readonly shape: unknown; readonly values: unknown };
}

const row = (...children: unknown[]): unknown => ({ row: { gap: 2, children } });
const button = (label: string, more: Record<string, unknown> = {}): unknown => ({ button: { label, ...more } });
const quiet = (label: string): unknown => button(label, { emphasis: 'quiet' });
const link = (label: string): unknown => ({ link: { to: '/shadcn-badge', label } });
const option = (value: string): unknown => ({ option: { value, label: `#${value}` } });

const PROFILE = { open: 'Edit profile', title: 'Edit profile', about: 'Change what others see here.', name: 'Name', save: 'Save', cancel: 'Cancel', close: 'Close' };
const LEAVE = { open: 'Leave team', title: 'Leave this team?', about: 'You will lose access to its files.', yes: 'Leave', no: 'Stay', close: 'Close' };
const CRUMBS = { label: 'Breadcrumb', home: 'Home', docs: 'Guides', page: 'Colours' };
const PAGES = { label: 'Pages', previous: 'Previous', next: 'Next', one: '1', two: '2', three: '3' };
const FAQ = { first: 'Is there a trial?', firstBody: 'Yes, for two weeks.', second: 'Can I stop?', secondBody: 'Yes, at any time.' };
const ACTIONS = { open: 'Options', copy: 'Copy', rename: 'Rename', remove: 'Remove' };
const FRUIT = { label: 'Fruit', placeholder: 'Pick a fruit', apple: 'Apple', banana: 'Banana', cherry: 'Cherry' };
const SIZES = { label: 'Size', small: 'Small', medium: 'Medium', large: 'Large' };
const NOTE = { open: 'Archive', note: 'The file was archived', undo: 'Undo', close: 'Dismiss' };
const TIP = { open: 'Print', tip: 'Print this page' };

const sections = { shape: { sections: [{ key: 'string', summary: 'string', body: 'string' }] }, values: { sections: [{ key: 'one', summary: FAQ.first, body: FAQ.firstBody }, { key: 'two', summary: FAQ.second, body: FAQ.secondBody }] } };
const TABS = { label: 'Settings', account: 'Account', team: 'Team', accountBody: 'Your name and email.', teamBody: 'Who can sign in.' };
const tabs = { shape: { tabs: [{ key: 'string', label: 'string' }] }, values: { tabs: [{ key: 'account', label: TABS.account }, { key: 'team', label: TABS.team }] } };
const panels = [{ text: { key: 'account', text: '#accountBody' } }, { text: { key: 'team', text: '#teamBody' } }];
const GRID = { caption: 'Orders', row: 'Select row', all: 'Select all rows', previous: 'Previous page', next: 'Next page', of: 'of', first: 'This is the first page', last: 'This is the last page' };
export const GRID_COLUMNS = [{ key: 'order', label: 'Order' }, { key: 'who', label: 'Customer' }, { key: 'total', label: 'Total' }];
export const GRID_ROWS = [['A-1', 'Ada', 40], ['A-2', 'Ben', 25], ['A-3', 'Cleo', 90]].map(cells => ({ key: String(cells[0]), cells }));

const crumbs = { breadcrumb: { label: '#label', size: 'body', items: [link('#home'), link('#docs'), link('#page')] } };
const pages = (more: Record<string, unknown>): unknown => ({ pagination: { label: '#label', current: 3, size: 'body', ...more, items: [link('#previous'), link('#one'), link('#two'), link('#three'), link('#next')] } });
const sizes = (variant: string, gap: number): unknown => ({ 'option-group': { label: '#label', gap, handle: 'sizes', behaviours: [{ 'pick-one': { labelledby: '@handle.sizes' } }], options: ['small', 'medium', 'large'].map((value, at) => ({ radio: { name: 'size', value, ...(at === 0 ? { checked: true } : {}), variant, label: `#${value}` } })) } });
const note = (emphasis: string): readonly unknown[] => [{ 'saved-note': { open: '#open', note: '#note', undo: '#undo', close: '#close', emphasis } }];
const leave = (more: Record<string, unknown>, opener: Record<string, unknown>, no: Record<string, unknown>, yes: Record<string, unknown>): readonly unknown[] => [
  row(button('#open', { ...opener, 'on press': { open: 'leave' } })),
  { dialog: { handle: 'leave', title: '#title', description: '#about', closelabel: '#close', closebutton: 'none', ...more, footer: [button('#no', { ...no, 'on press': { close: 'leave' } }), button('#yes', { ...yes, 'on press': { close: 'leave' } })] } },
];

/** A button that shows a note, for the two libraries that have one. It keeps whether the note shows, which a page may not (0053). */
export const SAVED_NOTE = {
  name: 'saved-note',
  level: 'block',
  kind: 'composition',
  purpose: 'A button, and the note its press shows until it is taken back.',
  aliases: [],
  props: { 'emphasis?': 'scale:emphasis' },
  text: Object.fromEntries(['open', 'note', 'undo', 'close'].map(name => [name, { shape: 'plain', required: true, purpose: `The words of ${name}.` }])),
  local: { shown: { shape: 'boolean', start: false, purpose: 'Whether the note shows.' } },
  composition: [
    row(button('@text.open', { emphasis: '@props.emphasis', 'on press': { set: { 'local.shown': true } } })),
    { toast: { shown: '@local.shown', message: '@text.note', closelabel: '@text.close', closebutton: 'none', 'on dismiss': { set: { 'local.shown': false } }, action: [button('@text.undo', { emphasis: 'text', 'on press': { set: { 'local.shown': false } } })] } },
  ],
};

export const PAIRS: Readonly<Record<string, Pair>> = {
  'shadcn-accordion': { library: 'shadcn', press: 'sections', words: FAQ, lists: sections, ours: [{ accordion: { sections: '@content.sections' } }] },
  'shadcn-alert': { library: 'shadcn', press: 'press', words: { title: 'Your card expires soon', about: 'Add a new one before June.', tone: 'Note' }, ours: [{ alert: { tone: 'info', headline: '#title', toneword: '#tone', body: [{ text: { text: '#about', tone: 'muted' } }] } }] },
  'shadcn-alert-dialog': { library: 'shadcn', press: 'window', opens: 'press', words: LEAVE, ours: leave({ alert: true, firstfocus: 'footer', width: 'small', titlesize: 'lede' }, { variant: 'shadcn.outline' }, { variant: 'shadcn.outline' }, { variant: 'shadcn.default' }) },
  'shadcn-badge': { library: 'shadcn', press: 'press', words: { default: 'New', secondary: 'Draft', destructive: 'Late', outline: 'Closed' }, ours: [row({ badge: { label: '#default' } }, ...['secondary', 'destructive', 'outline'].map(name => ({ badge: { label: `#${name}`, variant: `shadcn.${name}` } })))] },
  'shadcn-breadcrumb': { library: 'shadcn', press: 'links', words: CRUMBS, ours: [crumbs] },
  'shadcn-button': { library: 'shadcn', press: 'press', words: { default: 'Save', secondary: 'Share', outline: 'Export', ghost: 'Skip', destructive: 'Delete' }, ours: [row(...['default', 'secondary', 'outline', 'ghost', 'destructive'].map(name => button(`#${name}`, { variant: `shadcn.${name}` })))] },
  'shadcn-card': { library: 'shadcn', press: 'press', words: { title: 'Storage', about: 'Half of it is used.', body: 'Files stay for a year.', act: 'Get more' }, ours: [{ card: { variant: 'shadcn.panel', body: [{ stack: { padding: 4, gap: 1, children: [{ heading: { rank: 3, size: 'lede', weight: 'medium', text: '#title' } }, { text: { text: '#about', tone: 'muted' } }] } }, { stack: { paddinginline: 4, paddingend: 4, children: [{ text: { text: '#body' } }] } }, { stack: { padding: 4, wash: 'muted', children: [row(button('#act', { variant: 'shadcn.default' }))] } }] } }] },
  'shadcn-checkbox': { library: 'shadcn', press: 'tick', words: { agree: 'Send me news' }, ours: [{ checkbox: { name: 'news', variant: 'shadcn.labelled', label: '#agree' } }] },
  'shadcn-dialog': { library: 'shadcn', press: 'window', opens: 'press', words: PROFILE, ours: [row(button('#open', { variant: 'shadcn.outline', 'on press': { open: 'profile' } })), { dialog: { handle: 'profile', title: '#title', titlesize: 'lede', description: '#about', closelabel: '#close', closeemphasis: 'quiet', closetap: 'compact', width: 'small', body: [{ 'text-field': { name: 'name', label: '#name', variant: 'shadcn.tight' } }], footer: [button('#save', { variant: 'shadcn.default', 'on press': { close: 'profile' } })] } }] },
  'shadcn-drawer': { library: 'shadcn', press: 'window', opens: 'press', words: PROFILE, ours: [row(button('#open', { variant: 'shadcn.outline', 'on press': { open: 'profile' } })), { drawer: { handle: 'profile', side: 'bottom', title: '#title', titlesize: 'lede', description: '#about', closelabel: '#close', closebutton: 'none', footer: [button('#save', { variant: 'shadcn.default' }), button('#cancel', { variant: 'shadcn.outline', 'on press': { close: 'profile' } })] } }] },
  'shadcn-dropdown-menu': { library: 'shadcn', press: 'menu', opens: 'press', words: ACTIONS, ours: [{ menu: { label: '#open', 'trigger.emphasis': 'secondary', items: [quiet('#copy'), quiet('#rename'), { divider: {} }, quiet('#remove')] } }] },
  'shadcn-input': { library: 'shadcn', press: 'type', words: { label: 'Email', hint: 'you@example.com' }, ours: [{ 'text-field': { name: 'email', kind: 'email', label: '#label', placeholder: '#hint', maxwidth: 'wide', variant: 'shadcn.tight' } }] },
  'shadcn-menubar': { library: 'shadcn', press: 'menu', opens: 'press', words: { label: 'Editor', file: 'File', open: 'Open', print: 'Print', edit: 'Edit', undo: 'Undo' }, ours: [row({ menubar: { label: '#label', look: 'bar', menus: [{ menu: { label: '#file', 'trigger.emphasis': 'quiet', items: [quiet('#open'), { divider: {} }, quiet('#print')] } }, { menu: { label: '#edit', 'trigger.emphasis': 'quiet', items: [quiet('#undo')] } }] } })] },
  'shadcn-navigation-menu': { library: 'shadcn', press: 'links', words: { label: 'Main', start: 'Start here', first: 'First steps', second: 'Install', docs: 'Guides' }, ours: [{ region: { kind: 'navigation', label: '#label', children: [{ row: { gap: 1, children: [{ 'nav-disclosure': { label: '#start', links: [link('#first'), link('#second')] } }, link('#docs')] } }] } }] },
  'shadcn-pagination': { library: 'shadcn', press: 'links', words: PAGES, ours: [pages({})] },
  'shadcn-popover': { library: 'shadcn', press: 'window', opens: 'press', words: { open: 'About work', note: 'Work is what is left to do.' }, ours: [{ popover: { label: '#open', arrow: 'none', 'trigger.emphasis': 'secondary', body: [{ text: { text: '#note' } }] } }] },
  'shadcn-radio-group': { library: 'shadcn', press: 'radio', words: SIZES, ours: [sizes('shadcn.labelled', 0)] },
  'shadcn-select': { library: 'shadcn', press: 'select', opens: 'press', words: FRUIT, ours: [{ 'listbox-select': { label: '#label', labelunseen: true, placeholder: '#placeholder', maxwidth: 'narrow', emphasis: 'secondary', weight: 'regular', tone: 'muted', outline: 'faint', shadow: 'none', options: ['apple', 'banana', 'cherry'].map(option) } }] },
  'shadcn-sheet': { library: 'shadcn', press: 'window', opens: 'press', words: PROFILE, ours: [row(button('#open', { variant: 'shadcn.outline', 'on press': { open: 'profile' } })), { drawer: { handle: 'profile', side: 'end', firstfocus: 'body', title: '#title', titlesize: 'lede', description: '#about', closelabel: '#close', 'close.emphasis': 'quiet', closetap: 'compact', body: [{ 'text-field': { name: 'name', label: '#name', variant: 'shadcn.tight' } }], footer: [button('#save', { variant: 'shadcn.default' })] } }] },
  'shadcn-sonner': { library: 'shadcn', press: 'note', opens: 'press', words: NOTE, ours: note('secondary') },
  'shadcn-switch': { library: 'shadcn', press: 'tick', words: { quiet: 'Quiet hours' }, ours: [{ switch: { name: 'quiet', variant: 'shadcn.labelled', label: '#quiet' } }] },
  'shadcn-tabs': { library: 'shadcn', press: 'tabs', words: TABS, lists: tabs, ours: [{ tabs: { label: '#label', look: 'track', tabs: '@content.tabs', panelgap: 2, panels } }] },
  'shadcn-toggle': { library: 'shadcn', press: 'tick', words: { bold: 'Bold' }, ours: [row({ 'toggle-button': { variant: 'shadcn.ghost', mark: 'none', label: '#bold' } })] },
  'shadcn-tooltip': { library: 'shadcn', press: 'hover', opens: 'hover', words: TIP, ours: [{ tooltip: { text: '#tip', trigger: [button('#open', { variant: 'shadcn.outline' })] } }] },

  'mui-accordion': { library: 'mui', press: 'sections', words: FAQ, lists: sections, ours: [{ accordion: { many: true, sections: '@content.sections' } }] },
  'mui-alert': { library: 'mui', press: 'press', words: { title: 'Your card expires soon', about: 'Add a new one before June.', tone: 'Note' }, ours: [{ alert: { tone: 'info', headline: '#title', toneword: '#tone', body: [{ text: { text: '#about' } }] } }] },
  'mui-avatar': { library: 'mui', press: 'press', words: { person: 'Ada Bell', letters: 'AB' }, ours: [{ avatar: { name: '#person', initials: '#letters', variant: 'mui.circular' } }] },
  'mui-bottom-navigation': { library: 'mui', press: 'links', words: { label: 'Places', recent: 'Recent', saved: 'Saved', near: 'Nearby' }, ours: [{ 'toggle-group': { label: '#label', keep: true, items: ['recent', 'saved', 'near'].map((name, at) => ({ 'toggle-button': { ...(at === 0 ? { pressed: true } : {}), mark: 'none', label: `#${name}` } })) } }] },
  'mui-breadcrumb': { library: 'mui', press: 'links', words: { ...CRUMBS, separator: '/' }, ours: [{ breadcrumb: { ...crumbs.breadcrumb, separator: '#separator' } }] },
  'mui-button': { library: 'mui', press: 'press', words: { text: 'Skip', contained: 'Save', outlined: 'Export' }, ours: [row(...['text', 'contained', 'outlined'].map(name => button(`#${name}`, { variant: `mui.${name}` })))] },
  'mui-checkbox': { library: 'mui', press: 'tick', words: { agree: 'Send me news' }, ours: [{ checkbox: { name: 'news', variant: 'mui.standard', label: '#agree' } }] },
  'mui-chip': { library: 'mui', press: 'press', words: { filled: 'Design', outlined: 'Closed' }, ours: [row(...['filled', 'outlined'].map(name => ({ tag: { label: `#${name}`, round: 'round', variant: `mui.${name}` } })))] },
  'mui-dialog': { library: 'mui', press: 'window', opens: 'press', words: LEAVE, ours: leave({ width: 'regular', titlesize: 'lede' }, { variant: 'mui.outlined' }, { variant: 'mui.text' }, { variant: 'mui.text' }) },
  'mui-drawer': { library: 'mui', press: 'window', opens: 'press', words: { open: 'Open menu', label: 'Menu', inbox: 'Inbox', sent: 'Sent', close: 'Close' }, ours: [row(button('#open', { variant: 'mui.text', 'on press': { open: 'side' } })), { drawer: { handle: 'side', side: 'start', title: '#label', titleunseen: true, closelabel: '#close', closebutton: 'none', body: [quiet('#inbox'), quiet('#sent')] } }] },
  'mui-menu': { library: 'mui', press: 'menu', opens: 'press', words: ACTIONS, ours: [{ menu: { label: '#open', 'trigger.emphasis': 'quiet', items: [quiet('#copy'), quiet('#rename'), quiet('#remove')] } }] },
  'mui-pagination': { library: 'mui', press: 'links', words: PAGES, ours: [pages({ arrows: 'icon-only', size: 'small' })] },
  'mui-popover': { library: 'mui', press: 'window', opens: 'press', words: { open: 'About work', note: 'Work is what is left to do.' }, ours: [{ popover: { label: '#open', arrow: 'none', 'trigger.emphasis': 'primary', body: [{ text: { text: '#note' } }] } }] },
  'mui-radio-group': { library: 'mui', press: 'radio', words: SIZES, ours: [sizes('mui.standard', 0)] },
  'mui-select': { library: 'mui', press: 'select', opens: 'press', words: FRUIT, ours: [{ 'listbox-select': { label: '#label', labelplace: 'inside', placeholder: '#placeholder', maxwidth: 'narrow', emphasis: 'secondary', weight: 'regular', case: 'none', size: 'body', shadow: 'none', options: ['apple', 'banana', 'cherry'].map(option) } }] },
  'mui-snackbar': { library: 'mui', press: 'note', opens: 'press', words: NOTE, ours: note('quiet') },
  'mui-switch': { library: 'mui', press: 'tick', words: { quiet: 'Quiet hours' }, ours: [{ switch: { name: 'quiet', variant: 'mui.standard', label: '#quiet' } }] },
  'mui-tabs': { library: 'mui', press: 'tabs', words: TABS, lists: tabs, ours: [row({ tabs: { label: '#label', tabs: '@content.tabs', panels } })] },
  'mui-text-field': { library: 'mui', press: 'type', words: { label: 'Email' }, ours: [{ 'text-field': { name: 'email', kind: 'email', label: '#label', labelplace: 'inside', maxwidth: 'narrow', variant: 'mui.outlined' } }] },
  'mui-toggle-button': { library: 'mui', press: 'tick', words: SIZES, ours: [{ 'toggle-group': { label: '#label', keep: true, items: ['small', 'medium', 'large'].map((name, at) => ({ 'toggle-button': { ...(at === 0 ? { pressed: true } : {}), mark: 'none', label: `#${name}` } })) } }] },
  'mui-tooltip': { library: 'mui', press: 'hover', opens: 'hover', words: TIP, ours: [{ tooltip: { text: '#tip', trigger: [button('#open', { variant: 'mui.text' })] } }] },
  'muix-data-grid-composed': { library: 'mui-x', press: 'links', words: GRID, lists: { shape: { columns: [{ key: 'string', label: 'string' }], rows: [{ key: 'string', cells: [{}] }] }, values: { columns: GRID_COLUMNS, rows: GRID_ROWS } }, ours: [{ 'data-grid': { columns: '@content.columns', rows: '@content.rows', selectable: true, pagesize: 5, numeric: '4', caption: '#caption', selectlabel: '#row', selectalllabel: '#all', previouslabel: '#previous', nextlabel: '#next', pagesword: '#of', previousreason: '#first', nextreason: '#last' } }] },
};
