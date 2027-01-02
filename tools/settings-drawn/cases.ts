/**
 * Where each atom is tried. `base` is what the atom needs to draw at all. `when` gives a setting the state that shows it.
 * `unseen` lists the settings nothing drawn can show, each with why.
 */
import type { Page } from 'playwright';

export interface Node {
  readonly use: string;
  readonly props?: Readonly<Record<string, unknown>>;
  readonly text?: Readonly<Record<string, unknown>>;
  readonly slots?: Readonly<Record<string, readonly Node[]>>;
  readonly [field: string]: unknown;
}

export interface Context {
  readonly props?: Readonly<Record<string, unknown>>;
  readonly text?: Readonly<Record<string, unknown>>;
  readonly slots?: Readonly<Record<string, readonly Node[]>>;
  /** More fields of the node itself, such as its behaviours. */
  readonly node?: Readonly<Record<string, unknown>>;
  /** What the atom stands in. */
  readonly wrap?: (node: Node) => Node[];
  /** What a person does before it is read, such as resting the pointer on it. */
  readonly act?: (page: Page) => Promise<void>;
  /** The values to try, in place of the ones its shape gives. */
  readonly values?: readonly unknown[];
  readonly width?: number;
  readonly rtl?: boolean;
  /** Brand settings set apart, for a setting every sample brand happens to give the same figure as its default. */
  readonly brandSets?: string;
}

export interface AtomCase {
  /** It draws again after measuring itself, which the page's still clock does not move. */
  readonly slow?: boolean;
  readonly base?: Context;
  readonly when?: Readonly<Record<string, Context | readonly Context[]>>;
  readonly unseen?: Readonly<Record<string, string>>;
}

const text = (said: string): Node => ({ use: 'text', text: { text: said } });
const use = (block: string, props: Record<string, unknown> = {}, said: Record<string, unknown> = {}, more: Record<string, unknown> = {}): Node => ({ use: block, props, text: said, ...more });
const bound = (path: string): Record<string, unknown> => ({ $bind: path });
const row = (...items: Node[]): Node => use('row', {}, {}, { slots: { items } });
const inRow = (node: Node): Node[] => [row(node, text('Beside it'))];
const onRed = (node: Node): Node[] => [use('stack', { wash: 'danger-solid' }, {}, { slots: { items: [node] } })];
const inCard = (node: Node): Node[] => [use('card', {}, {}, { slots: { body: [node, use('link', { to: '/' }, { label: 'Follow', }, { handle: 'follow' })] } })];
const hover = (selector: string) => async (page: Page): Promise<void> => void (await page.hover(selector, { force: true }));
const focus = (selector: string) => async (page: Page): Promise<void> => void (await page.focus(selector));
const click = (selector: string) => async (page: Page): Promise<void> => void (await page.click(selector, { force: true }));

/** A nudge or a colour on a card's icon shows only while the pointer rests on the card. */
const cardHover = (more: Record<string, unknown> = {}): Context => ({ props: more, wrap: inCard, act: hover('ir-card') });
/** A field in a row takes its whole width step only with fullwidth. */
const wide: Context = { props: { maxwidth: 'xl' }, wrap: inRow, values: [true] };
/** What a person is told when a field is sent and does not fit. */
const sent = (block: string, props: Record<string, unknown>, said: Record<string, unknown>): Context => ({
  props,
  text: said,
  wrap: node => [use('form', {}, {}, { slots: { body: [node, use('button', { submits: true }, { label: 'Send' })] } })],
  act: click('ir-form ir-button button'),
});

const day = (date: string, title: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({ id: title, title, start: `${date}T09:00`, end: `${date}T10:30`, ...more });
const EVENTS = [day('2026-06-01', 'Plan'), { ...day('2026-06-01', 'A review of the plan that has a long name', { after: ['Plan'] }), start: '2026-06-01T11:00', end: '2026-06-01T11:30' }];
const TREE = [
  { label: 'Design', value: 'design', at: '2026-06-01', items: [{ label: 'Logos', value: 'logos' }, { label: 'Colours', value: 'colours' }] },
  { label: 'Notes', value: 'notes', at: '2026-07-01' },
];
const tree = { items: TREE, label: 'Files' };
/** The outline of one square country, for a map. */
const square = (x: number, y: number): unknown => ({ type: 'Polygon', coordinates: [[[x, y], [x + 15, y], [x + 15, y + 15], [x, y + 15], [x, y]]] });
const ROWS = [
  { month: 'April', sales: 120, costs: 90, third: 20, eighth: 10, from: 'April', to: 'North', at: 1, day: '2026-04-01', head: 'First' },
  { month: 'May', sales: 180, costs: 1100, third: 40, eighth: 12, from: 'May', to: 'North', at: 5, day: '2026-05-01', head: 'Second' },
  { month: 'June', sales: 150, costs: 130, third: 60, eighth: 14, from: 'June', to: 'North', at: 9, day: '2026-06-01', head: 'Third' },
];
const SERIES = [{ value: 'sales' }, { value: 'costs' }];
const EIGHT = ['sales', 'costs', 'third', 'eighth', 'at', 'sales', 'costs', 'third'].map(value => ({ value }));
const chart = (props: Record<string, unknown>, said: Record<string, unknown> = {}): Context => ({ props, text: said });
const cells = (...said: string[]): Record<string, readonly Node[]> => ({
  headers: [text('Name'), text('Amount'), text('Day')],
  cells: said.map(text),
});
const table = { slots: cells('One', '120', 'Monday', 'Two with much longer words than fit in a narrow column of a table', '80', 'Tuesday') };
const blocks = { items: [text('One'), text('Two is a good deal longer than one, so it wraps onto more lines than the others do in a column'), text('Three'), text('Four')] };
const ticks = [use('checkbox', { name: 'a' }, { label: 'One' }), use('checkbox', { name: 'b' }, { label: 'Two' })];
const radios = [use('radio', { name: 'r', value: '1', checked: true }, { label: 'One' }), use('radio', { name: 'r', value: '2' }, { label: 'Two' })];
const options = [use('option', { value: '1' }, { label: 'One' }), use('option', { value: '2' }, { label: 'Two' })];
/** Options in a list a person picks one of, with the first picked. */
const listed = (props: Record<string, unknown>): Context => ({
  props: { look: 'options', ...props },
  slots: { items: [use('option', { value: '1' }, { label: 'One' }), use('option', { value: '2' }, { label: 'Two' })] },
  node: { behaviours: [{ use: 'pick-option', with: { value: '1' } }] },
});
/** A row of tabs, the first chosen. */
const tabbed = (props: Record<string, unknown>): Context => ({
  props: { look: 'tabs', ...props },
  slots: { items: [use('button', {}, { label: 'One' }), use('button', {}, { label: 'Two' })] },
  node: { behaviours: [{ use: 'select-one', with: { selected: 0 } }] },
});
/** Something at the end of a field's box. */
const ends: Context = { slots: { end: [use('button', {}, { label: 'Go' })] } };
/** Links to the pages of a list. */
const pages: Context = { props: { look: 'pages' }, slots: { items: [use('link', { to: '/' }, { label: '1' }), use('link', { to: '/atoms' }, { label: '2' })] } };
/** Steps a person presses. */
const steps: Context = { props: { look: 'steps' }, slots: { items: [use('button', {}, { label: 'One' }), use('button', {}, { label: 'Two' }), use('button', {}, { label: 'Three' })] } };
/** A person types at the end of a field and leaves it. */
const typed = (selector: string, said: string) => async (page: Page): Promise<void> => {
  await page.focus(selector);
  await page.keyboard.press('End');
  await page.keyboard.type(said);
  await page.keyboard.press('Tab');
};
/** Unseen until pointed at: it stands in a box of its own, since the pointer rests on the page's own element. */
const unhovered: Context = { wrap: node => [use('stack', {}, {}, { slots: { items: [node] } })], values: ['hover'] };
const focused = (block: 'row' | 'stack'): Context => ({ slots: { items: [use('button', {}, { label: 'Press' })] }, act: focus(`ir-${block} button`) });

export const CASES: Readonly<Record<string, AtomCase>> = {
  amount: {
    unseen: { motion: 'Digits roll only as the figure changes, and a page drawn once has no change.' },
    when: {
      currency: { props: { kind: 'money' }, values: ['EUR'] },
      marks: { props: { value: 1234567.5 } },
      motion: { props: { value: 1234 } },
    },
  },
  announce: { when: { says: { values: [bound('handle.words')], wrap: node => [{ ...text('Read aloud'), handle: 'words' }, node] } } },
  avatar: { when: { src: { values: ['/shown.svg'] }, late: { props: { src: '/never.png', initials: 'AB' }, brandSets: '--motion-wait: 600000ms', values: [true] } } },
  badge: { base: { props: { outline: 'line' } } },
  button: {
    when: {
      chips: { values: [['One', 'Two']] },
      showlabel: { slots: { picture: [use('colour-area', { value: '#993366', shape: 'chip' }, { label: 'Red' })] }, values: [true] },
      waiting: {},
      name: { props: { submits: true } },
      iconframe: { props: { icon: 'close' } },
      fieldheight: { brandSets: '--field-height: 72px', values: [true] },
      cardhover: cardHover({ icon: 'next' }),
      arrowplace: { props: { expands: true, fullwidth: true } },
      waitingplace: { props: { waiting: true } },
      currentmark: { props: { current: true } },
      fullwidth: { wrap: inRow, values: [true] },
      spokenlabel: { values: ['The label and more'] },
      ownlook: { wrap: onRed },
    },
  },
  checkbox: {
    base: { props: {} },
    when: {
      chosenlook: { props: { look: 'chip', checked: true } },
      chosenwash: { props: { look: 'chip', checked: true } },
      chosenfill: { props: { look: 'card', checked: true } },
      chosentone: { props: { look: 'card', checked: true } },
    },
    unseen: { byenter: 'It acts on the Enter key in a form and draws nothing of its own.' },
  },
  'code-sample': {
    base: { text: { code: 'const a = 1;\nconsole.log(a);' } },
    when: {
      language: {},
      markedlabel: { props: { marked: '1' } },
      addedlabel: { props: { added: '1' } },
      removedlabel: { props: { removed: '1' } },
    },
  },
  'colour-area': {
    when: {
      value: { values: ['#993366'] },
      badwords: { props: { shape: 'chip', value: 'no colour' } },
      stops: { props: { shape: 'chip' }, values: [[{ at: 0, colour: 'rgb(255 0 0)' }, { at: 100, colour: 'rgb(0 0 255)' }]] },
    },
    unseen: { format: 'It is how the value is written in the change the block raises, and draws nothing.' },
  },
  'colour-field': { when: { value: { values: ['#993366'] } } },
  columns: {
    base: { slots: blocks },
    when: {
      columns: { values: ['1', '3'] },
      spans: { values: ['8 4'] },
      rowspans: { props: { spans: '6 6 6 6' }, values: ['2 1 1 1'] },
    },
  },
  'data-tree': {
    base: { props: { items: TREE }, text: { label: 'Files' } },
    when: {
      choosebranch: { props: { select: 'many' }, act: click('ir-data-tree [role="treeitem"] >> text=Design'), values: [true] },
      collapseicon: { props: { open: ['design'] }, values: ['close'] },
      depth: { props: { open: ['design'] }, values: [1] },
      removelabel: { props: { drop: true, tick: true, ticked: ['notes'] }, text: { removed: 'Removed' } },
      removed: { props: { drop: true, tick: true, ticked: ['notes'] }, text: { removelabel: 'Remove' }, act: click('ir-data-tree button[aria-label^="Remove"]') },
      renamelabel: { props: { rename: true }, act: async page => {
        await page.focus('ir-data-tree [role="treeitem"]');
        await page.keyboard.press('F2');
      } },
      items: { values: [TREE.slice(1)] },
      data: { props: { items: undefined }, values: [{ name: 'A file', size: 3 }] },
      longrows: { props: { items: Array.from({ length: 200 }, (_one, at) => ({ label: `Row ${at}` })), boxheight: 'sm' } },
      selected: { props: { select: 'one' }, values: [['notes']] },
      tick: { values: [true] },
      ticked: { props: { tick: true }, values: [['notes']] },
      open: { values: [['design']] },
      foldby: { props: { select: 'one', open: ['design'] }, act: click('ir-data-tree [role="treeitem"] >> text=Design') },
      openon: { act: async page => void (await page.hover('ir-data-tree [role="treeitem"] >> text=Design')) },
      endrows: { props: { open: ['design'] }, slots: { ends: [use('button', {}, { label: 'Go' })] }, values: [['logos']] },
      lines: { props: { open: ['design'] } },
      indent: { props: { open: ['design'] } },
      // Left out, the block stands at the far end of its row, so the other place is the one to try.
      endplace: { props: { endrows: ['design', 'notes'] }, slots: { ends: [use('button', {}, { label: 'Go' }), use('button', {}, { label: 'Stop' })] }, values: ['words'] },
      find: { values: ['Colo'] },
      first: { props: { select: 'one' }, values: ['2026-06-15'] },
      last: { props: { select: 'one' }, values: ['2026-06-15'] },
      shows: { props: { drop: true, select: 'one', selected: ['logos'] }, values: ['path'] },
      name: { props: { drop: true, selected: ['notes'], select: 'one' } },
      required: { props: { drop: true, name: 'f' }, values: [true] },
      readonly: { props: { drop: true }, values: [true] },
      density: { props: { drop: true } },
      fullwidth: { props: { drop: true, maxwidth: 'xl' }, wrap: inRow, values: [true] },
      boxheight: { props: { items: Array.from({ length: 60 }, (_one, at) => ({ label: `Row ${at}` })) } },
      branchicon: {},
      openicon: { props: { open: ['design'] } },
      leaficon: {},
      aftericon: {},
      arrowicon: { props: { drop: true } },
      hint: { props: { move: true }, text: { moved: 'moved' } },
      moved: { props: { move: true }, text: { hint: 'Alt and arrows move it' }, act: async page => {
        await page.focus('ir-data-tree [role="treeitem"]');
        await page.keyboard.press('Alt+ArrowDown');
      } },
      none: { props: { drop: true, search: true }, act: async page => {
        await page.click('ir-data-tree input');
        await page.fill('ir-data-tree input', 'zzz');
      } },
      loading: { props: { items: [{ label: 'More', value: 'more', more: true }], open: ['more'] } },
      outside: { props: { select: 'one', first: '2026-06-15' } },
      reason: { props: { disabled: true } },
    },
  },
  'date-field': { when: { value: { values: ['2026-12-07'] }, fullwidth: wide, endlook: ends } },
  'date-time': { base: { props: { value: '2026-12-07T09:30:00Z' } }, when: { value: { values: ['2027-01-31'] }, show: { values: ['both', 'month', 'time'] } } },
  'day-grid': {
    base: { props: { month: '2026-12' } },
    when: {
      contentdates: { slots: { content: [text('Booked')] }, values: [['2026-12-07']] },
      readypick: { values: ['2026-12-09'] },
      unpick: { props: { start: '2026-12-07' }, act: click('ir-day-grid tbody tr:nth-child(2) td:nth-child(2)'), values: [true] },
      month: { values: ['2027-02'] },
      days: { props: { pick: 'several' }, values: [['2026-12-07', '2026-12-09']] },
      start: { values: ['2026-12-07'] },
      end: { props: { pick: 'range', start: '2026-12-07' }, values: ['2026-12-14'] },
      min: { values: ['2026-12-10'] },
      max: { values: ['2026-12-10'] },
      unavailable: { values: [[{ date: '2026-12-08', reason: 'Closed' }]] },
      view: { values: ['month', 'year'] },
      notes: { values: [[{ date: '2026-12-08', label: 'Due' }]] },
      firstquarter: { props: { unit: 'quarter' } },
      secondquarter: { props: { unit: 'quarter' } },
      thirdquarter: { props: { unit: 'quarter' } },
      fourthquarter: { props: { unit: 'quarter' } },
      weekheading: { props: { weeknumbers: true } },
      reason: { props: { disabled: true } },
      startprompt: { props: { pick: 'range' }, text: { endprompt: 'Pick the last day' } },
      endprompt: { props: { pick: 'range' }, text: { startprompt: 'Pick the first day' }, act: click('ir-day-grid td:nth-child(3)') },
    },
  },
  dial: {
    when: {
      marks: { values: [[{ value: 0, label: 'North' }, { value: 50 }]] },
      valuewords: { props: { showvalue: true }, values: ['{value} degrees'] },
      reason: { props: { disabled: true } },
    },
    unseen: { bigstep: 'It is how far the Page keys move, and draws nothing.', wrap: 'It is what the keys do past the greatest value, and draws nothing.' },
  },
  disclosure: {
    when: {
      keepopen: { props: { rank: 3, open: true }, text: { reason: 'One stays open' }, values: [true] },
      tap: { brandSets: '--tap-roomy: 90px', values: ['roomy'] },
      reason: { props: { disabled: true } },
    },
  },
  'field-error': {
    when: {
      iconunseen: { text: { text: 'Give a name' }, values: [true] },
      atsend: { text: { text: 'Give a name' }, wrap: node => [use('form', {}, {}, { slots: { body: [use('text-field', { name: 'f', required: true }, { label: 'Name' }, { handle: 'name' }), { ...node, props: { ...node.props, for: 'f' } }] } })] },
    },
  },
  'field-group': {
    base: { slots: { body: ticks } },
    when: {
      disabled: { text: { reason: 'Not yet' } },
      invalid: sent('field-group', { required: true }, {}),
      reason: { props: { disabled: true } },
    },
  },
  'file-field': {
    when: {
      iconalone: { props: { drawn: 'button', icon: 'close' }, text: { button: 'Attach' }, values: [true] },
      button: { props: { drawn: 'button' } },
    },
  },
  'file-preview': { unseen: { from: 'It needs a file a person has chosen.', at: 'It needs files a person has chosen.', of: 'It needs a file a person has chosen.' } },
  'gradient-field': {
    when: {
      value: { values: [[{ at: 0, colour: '#336699' }, { at: 100, colour: '#993366' }]] },
      colour: { values: ['#33aa66'] },
    },
  },
  highlight: {
    when: {
      noaccents: { props: { find: 'cafe' }, text: { text: 'A café is open' }, values: [true] },
      washes: { props: { terms: ['open'] }, text: { text: 'A shop is open' }, values: [['danger-solid']] },
    },
  },
  icon: { base: { props: { name: 'next' } }, when: { cardhover: cardHover() } },
  image: {
    base: { props: { name: 'landscape' } },
    when: {
      picture: { props: { name: undefined }, values: [{ src: '/none.png', alt: 'A picture', width: 40, height: 30 }] },
      fit: { props: { ratio: 'square', width: 'regular' } },
      stretch: { wrap: node => [row(node, use('stack', {}, {}, { slots: { items: [text('a'), text('b'), text('c'), text('d'), text('e'), text('f'), text('g'), text('h')] } }))] },
      turn: { props: { ratio: 'square' } },
      place: { props: { ratio: 'square', fit: 'contain' } },
      backing: {},
      padding: {},
      presses: { act: hover('ir-image img'), values: [true] },
      loads: { values: [false] },
      fitscreen: { values: [true] },
    },
  },
  layer: {
    base: { props: { boxheight: 'md' }, slots: { fill: [use('image', { name: 'landscape' })], 'top-start': [text('New')], bottom: [text('A caption')] } },
    when: {
      wholescreen: { props: { waiting: true }, slots: { fill: [text('Behind'), text('Working')] }, values: [true] },
      overhang: { values: [true] },
      circlemarks: { props: { overhang: true }, values: [true] },
      stretch: { values: [true] },
    },
  },
  link: {
    base: { props: { to: '/atoms' } },
    when: {
      to: { values: ['/atoms-more'] },
      cardhover: cardHover({ icon: 'next' }),
      currentmark: { act: async page => void (await page.evaluate(() => document.querySelector('ir-link a')?.setAttribute('aria-current', 'page'))) },
      spokenlabel: { values: ['The label and more'] },
      newwindowlabel: { props: { opens: 'new' } },
      reason: { props: { disabled: true } },
    },
  },
  heading: {
    when: {
      to: { values: ['/atoms'] },
      href: { values: ['/atoms'] },
      underline: { props: { href: '/atoms' } },
    },
  },
  list: {
    base: { slots: { items: [text('One'), text('Two'), text('Three')] } },
    when: {
      round: { ...pages, values: ['card', 'pill'] },
      pageframe: pages,
      stepmarker: { ...steps, values: ['dot'] },
      markertone: { props: { kind: 'bullets' } },
      edges: { props: { look: 'pages' }, slots: { items: [use('link', { to: '/', icon: 'next' }, { label: 'Next' }), use('link', { to: '/atoms' }, { label: '2' })] } },
      tap: { slots: { items: [use('link', { to: '/' }, { label: 'One' })] } },
      markersize: steps,
      // The step a person is on is marked by what holds the steps, as the steps recipe does.
      chosentone: { ...steps, act: async page => void (await page.evaluate(() => document.querySelector('ir-list ir-button:last-of-type button')?.setAttribute('aria-current', 'step'))) },
      thickness: steps,
    },
  },
  masonry: {
    base: { props: { columns: '2' }, slots: blocks },
    when: {
      columns: { values: ['3'] },
      fill: { values: ['down', 'in-turn'] },
      pins: { values: ['2 2 2 2'] },
    },
    unseen: { motion: 'A block slides only while it changes place.' },
  },
  meter: { when: { sections: { props: { look: 'ring' }, values: [[{ value: 20, tone: 'accent' }, { value: 30, tone: 'success' }]] } } },
  'number-field': { when: { fullwidth: wide, endlook: ends } },
  option: {
    when: {
      ruled: { wrap: node => [use('stack', { look: 'options' }, {}, { slots: { items: [use('option', { value: '0' }, { label: 'First' }), node] } })] },
    },
    unseen: { value: 'It is what is sent when the choice is picked.' },
  },
  'outside-link': {
    base: { props: { href: 'https://example.org/' }, text: { label: 'Site' } },
    when: {
      cardhover: cardHover({ icon: 'next' }),
      spokenlabel: { values: ['Site and more'] },
      newwindowlabel: { props: { opens: 'new' } },
      reason: { props: { disabled: true } },
      tone: { props: { look: 'button', emphasis: 'quiet' } },
      outline: { props: { look: 'button' } },
      ownlook: { props: { look: 'button' }, wrap: onRed },
      currentmark: { props: { current: true } },
    },
  },
  overlay: {
    base: { props: { open: true }, text: { label: 'A window' }, slots: { body: [text('Words'), use('button', {}, { label: 'Done' })], footer: [use('button', {}, { label: 'Close' })] } },
    unseen: {
      giveway: 'It moves only while another window opens over it.',
      stacking: 'It says whether it may open over another window.',
      resettabs: 'It tells the tabs inside to go back as it opens.',
    },
    when: {
      // It draws back only while a second window is open over it.
      drawback: { props: { giveway: true, side: 'end' }, wrap: node => [node, use('overlay', { open: true }, { label: 'Over it' }, { slots: { body: [text('More')] } })] },
      describedby: { slots: { body: [{ ...text('What it is about'), handle: 'note' }] }, values: [bound('handle.note')] },
      firstfocus: { values: ['footer', 'body'] },
      // Only a field that already holds words has any to pick out.
      selectfirst: { slots: { body: [use('text-field', { field: 'f', name: 'f', value: 'Old name' }, { label: 'Name' })] }, values: [true] },
    },
  },
  progress: {
    base: { props: { value: 40, max: 100 }, text: { label: 'Done so far' } },
    when: {
      shownames: { props: { sections: [{ value: 40, name: 'Done' }, { value: 30, name: 'Left' }] }, values: [true] },
      boxheight: { props: { upright: true } },
      sections: { props: { look: 'ring' }, values: [[{ value: 20, tone: 'accent' }, { value: 30, tone: 'success' }]] },
      sweep: { props: { look: 'arc' } },
      size: { props: { look: 'ring', shownumber: true } },
      weight: { props: { look: 'ring', shownumber: true } },
      numbertone: { props: { look: 'ring', shownumber: true } },
      wordsplace: { props: { look: 'arc' } },
      turning: { props: { look: 'ring' } },
      valuewords: { values: ['{value} of {max} files'] },
    },
  },
  radio: {
    base: { props: { name: 'r', value: '1' } },
    unseen: { clears: 'It is what a press on the chosen symbol does, and draws nothing.' },
    when: {
      chosenlook: { props: { look: 'chip', checked: true } },
      chosenwash: { props: { look: 'chip', checked: true } },
      chosenfill: { props: { look: 'card', checked: true } },
      chosentone: { props: { look: 'card', checked: true } },
      emptytone: { props: { markicon: 'close' } },
      upto: { props: { markicon: 'close' }, wrap: node => [row(use('radio', { name: 'r', value: '0', markicon: 'close' }, { label: 'None' }), node, use('radio', { name: 'r', value: '2', markicon: 'close', checked: true }, { label: 'Two' }))] },
      spokenlabel: { values: ['The label and more'] },
      reason: { props: { disabled: true } },
    },
  },
  'rich-text': {
    base: {
      props: { value: [{ parts: [{ text: 'A link', link: 'https://example.org/', opens: 'new' }, { text: ' struck', strike: true }] }, { image: 'landscape' }] },
      text: { newwindowlabel: 'opens in a new window', strucklabel: 'struck out' },
    },
    when: {
      value: { values: [[{ parts: [{ text: 'Other words' }] }]] },
      newwindowlabel: {},
      strucklabel: {},
      iconsize: {},
      icontone: {},
      picturebacking: {},
      picturepadding: {},
      pictureround: {},
      pictureedge: {},
    },
  },
  'rich-text-editor': { when: { value: { values: [[{ parts: [{ text: 'Some words' }] }]] }, reason: { props: { disabled: true } } } },
  row: {
    base: { slots: { items: [text('One'), text('Two')] } },
    when: {
      barthickness: tabbed({}),
      itempadding: tabbed({}),
      chosenweight: tabbed({}),
      tabweight: tabbed({}),
      shown: unhovered,
      react: focused('row'),
      tabpadding: { props: { look: 'tabs' }, slots: { items: [use('button', {}, { label: 'One' })] } },
      numbergap: tabbed({ numbers: true }),
      numbertone: tabbed({ numbers: true }),
      bartone: tabbed({}),
      tap: { slots: { items: [use('button', {}, { label: 'One' })] } },
      density: { slots: { items: [use('button', {}, { label: 'One' })] } },
      markerfill: { props: { look: 'segments', raised: true }, slots: { items: radios } },
      chosentone: { props: { look: 'segments' }, slots: { items: radios } },
      disabled: { slots: { items: [use('toggle-button', {}, { label: 'One' })] }, text: { reason: 'Not yet' } },
      reason: { props: { disabled: true }, slots: { items: [use('toggle-button', {}, { label: 'One' })] } },
    },
  },
  schedule: {
    base: { props: { events: EVENTS, start: '2026-06-01', from: 8, to: 12 }, text: { label: 'A week' } },
    when: {
      allday: { props: { events: [...EVENTS, { id: 'away', title: 'Away', start: '2026-06-01', allday: true }] } },
      resourcehead: { props: { view: 'timeline', resources: [{ id: 'one', name: 'Room one' }] } },
      weekends: { props: { start: '2026-06-06' }, values: [true] },
      events: { values: [EVENTS.slice(1)] },
      start: { values: ['2026-07-06'] },
      resources: { props: { view: 'day' }, values: [[{ id: 'one', title: 'Room one' }, { id: 'two', title: 'Room two' }]] },
      tint: {},
      cut: {},
      hint: { props: { edit: true } },
      follows: {},
    },
  },
  'scroll-box': {
    // It scrolls to its end once it has its size, in the browser's own time.
    slow: true,
    base: { props: { boxheight: 'sm' }, text: { label: 'Log' }, slots: { body: Array.from({ length: 40 }, (_one, at) => text(`Line ${at}`)) } },
    when: { tabstop: { slots: { body: [text('One line')] }, values: ['needed'] } },
  },
  'segment-field': {
    base: { props: { field: 'f', name: 'f' }, text: { emptylabel: 'empty' } },
    when: {
      value: { values: ['2026-12-07'] },
      endvalue: { props: { range: true, value: '2026-12-01' }, text: { startlabel: 'Start', endlabel: 'End' }, values: ['2026-12-07'] },
      // Only a figure under ten has a nought to drop, and only a twelve hour clock has the part for before or after noon.
      leadingzero: { props: { value: '2026-01-05' }, values: ['drop'] },
      periodplaceholder: { props: { holds: 'time', hourcycle: 'h12' } },
      fullwidth: wide,
      endlook: ends,
      hourplaceholder: { props: { holds: 'time' } },
      minuteplaceholder: { props: { holds: 'time' } },
      secondplaceholder: { props: { holds: 'time', seconds: true } },
      startlabel: { props: { range: true }, text: { endlabel: 'End' } },
      endlabel: { props: { range: true }, text: { startlabel: 'Start' } },
      reason: { props: { disabled: true } },
    },
    unseen: { step: 'It is how far the arrow keys move the minutes.' },
  },
  select: {
    base: { props: { field: 'f', name: 'f' }, slots: { options } },
    when: {
      value: { values: ['2'] },
      chosen: { props: { multiple: true }, values: [['2']] },
      fullwidth: wide,
      endlook: ends,
      reason: { props: { disabled: true } },
    },
  },
  'skip-link': { base: { props: { to: 'main' } }, when: { tap: { act: focus('ir-skip-link a'), values: ['compact', 'roomy'] } } },
  slider: {
    base: { props: { field: 'f', name: 'f', value: 40 } },
    when: {
      marks: { values: [[{ value: 0, label: 'None' }, { value: 100, label: 'All' }]] },
      nofill: { values: [true] },
      fillfrom: { props: { min: -100, max: 100 }, values: [0] },
      reason: { props: { disabled: true } },
    },
    unseen: { bigstep: 'It is how far the Page keys move, and draws nothing.' },
  },
  stack: {
    base: { slots: { items: [text('One'), text('Two')] } },
    when: {
      shown: unhovered,
      react: focused('stack'),
      washwords: { props: { wash: 'warning' } },
      itempadding: { props: { look: 'menu' }, slots: { items: [use('button', {}, { label: 'One' }), use('button', {}, { label: 'Two' })] } },
      hoverwash: { act: hover('ir-stack') },
      chosenfill: listed({}),
      chosentone: listed({ chosenfill: true }),
    },
  },
  switch: {
    base: { props: { name: 's' } },
    when: {
      tone: { props: { checked: true } },
      spokenlabel: { values: ['The label and more'] },
      reason: { props: { disabled: true } },
    },
    unseen: { byenter: 'It acts on the Enter key in a form and draws nothing of its own.' },
  },
  table: {
    // It measures itself after it is first drawn.
    slow: true,
    base: { ...table, text: { caption: 'A table' } },
    when: {
      columncount: { props: { rowheadercolumns: '1' }, slots: { headers: [], cells: [text('Name'), text('Ann')] }, values: [2] },
      rowheadercolumns: { values: ['1 2'] },
      numeric: { values: ['2'] },
      stretch: { slots: { headers: [text('Name')], cells: [use('button', {}, { label: 'Go' })] } , values: ['1'] },
      tintticked: { slots: { headers: [text('Name')], cells: [use('checkbox', { name: 'c', checked: true }, { label: 'One' })] } },
      groupkeys: { slots: { groups: [text('Both')] }, values: [['a', 'a', '']] },
      levels: { values: [[1, 2]] },
      treecolumn: { props: { levels: [1, 2] }, values: [2] },
      rowtones: { values: [['danger', 'muted']] },
      sortcolumn: { props: { direction: 'ascending' }, values: [2] },
      pagescroll: {
        props: { stickyheads: true },
        slots: { headers: Array.from({ length: 12 }, (_one, at) => text(`Quarterly revenue ${at}`)), cells: Array.from({ length: 24 }, (_one, at) => text(`Figure ${at} in the row`)) },
        values: [true],
        width: 800,
      },
      rowhover: { act: hover('ir-table tbody td'), values: [true] },
      headfit: { slots: { headers: [use('checkbox', { name: 'all', labelunseen: true }, { label: 'All' })], cells: [text('a')] } },
      cut: { props: { widths: 'sm' }, values: ['1'] },
      spans: { values: [[{ row: 1, column: 1, across: 2 }]] },
      footspans: { slots: { foot: [text('Total'), text('200')] }, values: ['2 1'] },
      detail: { values: [true] },
    },
  },
  tag: { when: { reason: { props: { disabled: true } } } },
  'text-area': {
    base: { props: { field: 'f', name: 'f' } },
    when: {
      signlook: { props: { signs: '@', value: 'Ask @ann today' }, values: ['tokens'] },
      maxrows: { props: { value: 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj' }, values: [2] },
      format: { props: { value: '{"a":1}' }, text: { invalid: 'Not JSON' }, act: typed('ir-text-area textarea', ' ') },
      fullwidth: wide,
      tap: ends,
      slotplace: ends,
      invalid: { props: { minlength: 5 }, act: typed('ir-text-area textarea', 'ab') },
      reason: { props: { disabled: true } },
    },
  },
  'text-field': {
    base: { props: { name: 'f' }, text: { label: 'Name' } },
    when: {
      maskletters: { props: { mask: 'AAA', value: 'xyz' }, values: ['abc'] },
      boxes: { props: { digits: true, maxlength: 6 }, values: [true] },
      boxgroup: { props: { digits: true, maxlength: 6, boxes: true }, values: [3, 2] },
      joined: { props: { digits: true, maxlength: 6, boxes: true } },
      boxgap: { props: { digits: true, maxlength: 6, boxes: true } },
      boxwidth: { props: { digits: true, maxlength: 6, boxes: true } },
      decimals: { props: { format: 'thousands', value: '1234.5' }, values: [2] },
      dateshows: { props: { format: 'date', value: '2027-01-31' } },
      datedisplay: { props: { format: 'date', dateshows: 'date', value: '2027-01-31' } },
      fullwidth: wide,
      endlook: ends,
      wraps: { width: 320, slots: { start: [row(use('tag', {}, { label: 'First word' }), use('tag', {}, { label: 'Second word' }), use('tag', {}, { label: 'Third word' }))] } },
      invalid: { props: { minlength: 5 }, act: typed('ir-text-field input', 'ab') },
      reason: { props: { disabled: true } },
    },
  },
  'time-field': { when: { value: { values: ['09:30'] }, fullwidth: wide, endlook: ends } },
  'toggle-button': {
    when: {
      chosentone: { props: { pressed: true } },
      mark: { props: { pressed: true, icon: 'close' }, values: ['none', 'filled'] },
      pressedtone: { props: { pressed: true, wash: 'clear' } },
      pressedwash: { props: { pressed: true } },
      pressededge: { props: { pressed: true } },
      spokenlabel: { values: ['The label and more'] },
      reason: { props: { disabled: true } },
    },
    unseen: { withform: 'It acts when the form round it is sent or reset.' },
  },
  video: { unseen: { captionslabel: 'It names a captions track, which the browser draws in its own player.' } },
  plot: {
    // It measures its words after it is first drawn, in the browser's own time.
    slow: true,
    base: { props: { rows: ROWS, x: 'month', series: SERIES }, text: { label: 'Sales', nameone: 'Sales', nametwo: 'Costs' } },
    when: {
      rows: { values: [ROWS.slice(1)] },
      x: { values: ['head'] },
      series: { values: [SERIES.slice(1)] },
      across: {},
      xkind: { props: { x: 'at' }, values: ['number'] },
      kind: { values: ['money', 'percent'] },
      endkind: { props: { series: [{ value: 'sales' }, { value: 'costs', axis: 'end' }] }, values: ['percent', 'money'] },
      scale: { values: ['log'] },
      endscale: { props: { series: [{ value: 'sales' }, { value: 'costs', axis: 'end' }] }, values: ['log'] },
      thickness: { props: { look: 'donut' } },
      // Bars need the half place at each end, so only lines run from one end to the other.
      flush: { props: { series: [{ value: 'sales', kind: 'line' }] }, values: [true] },
      columntop: { props: { look: 'cells' }, values: ['head'] },
      valueplace: { props: { look: 'pie', values: true }, values: ['outside', 'inside'] },
      shown: { values: [['costs']] },
      keyalign: { values: ['end', 'start'] },
      nokey: { props: { look: 'cells' }, values: [true] },
      note: { act: hover('ir-plot svg'), values: ['list'] },
      follow: { props: { note: 'list' }, act: async page => void (await page.hover('ir-plot svg', { position: { x: 120, y: 60 }, force: true })), values: [true] },
      cellsize: { props: { look: 'cells' }, values: ['large', 'small'] },
      cellgap: { props: { look: 'cells' }, values: ['none', 'regular'] },
      shade: { props: { look: 'cells' }, values: ['tint'] },
      projection: { props: { look: 'map', shape: 'place', series: [{ value: 'sales' }], rows: [{ month: 'A', sales: 1, place: square(0, 0) }, { month: 'B', sales: 2, place: square(20, 55) }] }, values: ['mercator'] },
      nametwo: {},
      namethree: { props: { series: EIGHT.slice(0, 3) } },
      namefour: { props: { series: EIGHT } },
      namefive: { props: { series: EIGHT } },
      namesix: { props: { series: EIGHT } },
      nameseven: { props: { series: EIGHT } },
      nameeight: { props: { series: EIGHT } },
      lineone: { props: { lines: [{ at: 100 }] } },
      linetwo: { props: { lines: [{ at: 100 }, { at: 150 }] } },
      linethree: { props: { lines: [{ at: 100 }, { at: 150 }, { at: 170 }] } },
      linefour: { props: { lines: [{ at: 100 }, { at: 150 }, { at: 170 }, { at: 180 }] } },
      lines: { values: [[{ at: 100 }]] },
      currency: { props: { kind: 'money' }, values: ['EUR'] },
      endcurrency: { props: { endkind: 'money', series: [{ value: 'sales' }, { value: 'costs', axis: 'end' }] }, values: ['EUR'] },
    },
  },
};
