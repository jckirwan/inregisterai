/**
 * The behaviours base (0053), on the seven sample compositions, drawn by the live runtime in a fake DOM (happy-dom). Each
 * behaviour is driven by the keyboard or the pointer, its ARIA is read back, and each one that moves anything is run again
 * with less motion asked for. Run in its own process by `behaviours.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

/** Anything said on the console: a behaviour should say nothing. */
const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

/** The screen as the test says it is: narrow or wide, and whether less motion is asked for. */
const screen = { narrow: false, less: false };
const listeners = new Set<() => void>();
const matchMedia = (query: string): MediaQueryList =>
  ({
    media: query,
    get matches() {
      return query.includes('reduce') ? screen.less : query.includes('max-width') ? screen.narrow : false;
    },
    addEventListener: (_: string, run: () => void) => listeners.add(run),
    removeEventListener: (_: string, run: () => void) => listeners.delete(run),
  }) as unknown as MediaQueryList;
Reflect.set(globalThis, 'matchMedia', matchMedia);
Reflect.set(window, 'matchMedia', matchMedia);
/** Every animation a behaviour starts. */
let animations = 0;
Reflect.set(window.HTMLElement.prototype, 'animate', function animate() {
  animations += 1;
  return { finished: Promise.resolve(), cancel() {} };
});

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const page = {
  name: 'behaviours-test',
  level: 'page',
  kind: 'composition',
  route: '/behaviours-test',
  purpose: 'Test page.',
  frame: 'plain',
  content: { key: 'behaviours-test', handedIn: true, shape: { type: 'object', properties: Object.fromEntries(['open', 'title', 'message', 'done', 'more', 'moreText', 'note', 'noteText', 'menu', 'steps', 'links'].map(name => [name, {}])) } },
  composition: [
    { use: 'button', handle: 'opener', text: { label: bind('content.open') }, on: { press: { open: 'confirm' } } },
    {
      use: 'confirm-overlay',
      handle: 'confirm',
      text: { title: bind('content.title'), message: bind('content.message'), done: bind('content.done') },
      on: { done: { action: 'close' } },
    },
    { use: 'show-more', props: { open: bind('state.t.more') }, text: { label: bind('content.more'), more: bind('content.moreText') }, on: { expand: { action: 'more', args: { open: bind('event.open') } } } },
    { use: 'anchored-note', props: { open: bind('state.t.note') }, text: { label: bind('content.note'), note: bind('content.noteText') }, on: { expand: { action: 'note', args: { open: bind('event.open') } } } },
    { use: 'step-list', props: { steps: bind('content.steps'), current: bind('state.t.step') } },
    { use: 'tab-set', props: { tabs: bind('state.t.tabs'), selected: bind('state.t.tab') }, text: { title: bind('content.title') }, on: { choose: { action: 'tab', args: { tab: bind('event.key') } }, move: { action: 'move', args: { tab: bind('event.key') } } } },
    { use: 'fold-links', props: { open: bind('state.t.fold'), links: bind('content.links') }, text: { menu: bind('content.menu') }, on: { expand: { action: 'fold', args: { open: bind('event.open') } } } },
    { use: 'reorder-list', props: { entries: bind('state.t.order') }, on: { reorder: { action: 'reorder', args: { key: bind('event.key'), from: bind('event.from'), to: bind('event.to') } } } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const content = {
  open: 'Open',
  title: 'Account',
  message: 'Sure?',
  done: 'Save',
  more: 'More',
  moreText: 'Hidden words',
  note: 'Note',
  noteText: 'A note',
  menu: 'Menu',
  steps: [
    { key: 'one', label: 'One' },
    { key: 'two', label: 'Two' },
    { key: 'three', label: 'Three' },
  ],
  links: [
    { key: 'a', label: 'A', to: '/a' },
    { key: 'b', label: 'B', to: '/b' },
  ],
};
const tabs = [
  { key: 'plan', label: 'Plan', body: 'Plan body' },
  { key: 'people', label: 'People', body: 'People body' },
  { key: 'billing', label: 'Billing', body: 'Billing body' },
];
const entries = [
  { key: 'first', label: 'First' },
  { key: 'second', label: 'Second' },
  { key: 'third', label: 'Third' },
];

interface T {
  confirm: boolean;
  more: boolean;
  note: boolean;
  step: string;
  tabs: typeof tabs;
  tab: string;
  fold: boolean;
  order: typeof entries;
}
let state: { t: T } = { t: { confirm: false, more: false, note: false, step: 'two', tabs, tab: 'plan', fold: false, order: entries } };
const asked: { action: string; args: Record<string, unknown> }[] = [];
const target = document.createElement('div');
document.body.append(target);
const set = (change: Partial<T>): void => {
  state = { t: { ...state.t, ...change } };
  drawn.update(state);
};
const drawn = drawPage(target, {
  definition: definition as never,
  page: page.name,
  content,
  state,
  onAction: ({ action, args }) => void asked.push({ action, args: { ...args } }),
});
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
const key = (on: Element | null, name: string, more: KeyboardEventInit = {}): boolean => (on as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));
const last = (): { action: string; args: Record<string, unknown> } | undefined => asked[asked.length - 1];
const $ = <E extends Element = HTMLElement>(selector: string, inside: ParentNode = target): E => inside.querySelector(selector) as E;
const $$ = (selector: string, inside: ParentNode = target): HTMLElement[] => [...inside.querySelectorAll<HTMLElement>(selector)];
const seen: Record<string, unknown> = {};
await tick();

// dismiss, focus-restore and trap-focus, on the confirm overlay.
{
  // The overlay stack owns whether it is open (0053): the opener asks it, and dismissing asks it to close.
  const opener = $('ir-button button');
  opener.focus();
  opener.click();
  await tick();
  const dialog = $<HTMLDialogElement>('ir-overlay dialog');
  const modal = dialog.getAttribute('aria-modal');
  const inside = $$('button', dialog);
  const done = inside[inside.length - 1] as HTMLElement;
  done.focus();
  key(done, 'Tab');
  const wrapped = document.activeElement === inside[0];
  key(inside[0] ?? null, 'Tab', { shiftKey: true });
  const wrappedBack = document.activeElement === done;
  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  await tick();
  const escape = { held: cancel.defaultPrevented, closed: !dialog.open, focusBack: document.activeElement === opener };
  opener.click();
  await tick();
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 900, clientY: 700 }));
  dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 900, clientY: 700 }));
  await tick();
  const outside = { closed: !dialog.open };
  opener.click();
  await tick();
  asked.length = 0;
  const answer = $$('button', dialog);
  (answer[answer.length - 1] as HTMLElement).click();
  await tick();
  // Its button raises the composition's own event, which the page answers with an action.
  const answered = last();
  seen['confirm'] = { modal, wrapped, wrappedBack, escape, outside, done: answered, stillOpen: dialog.open };
  const dismissCancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(dismissCancel);
  await tick();
  Object.assign(seen['confirm'] as object, { focusBack: document.activeElement === opener, modalAfter: dialog.getAttribute('aria-modal') });
}

// disclose, with motion and with less motion.
{
  const control = $('ir-stack ir-button[data-ir-disclose] button') ?? $$('ir-button button').find(one => one.textContent === 'More');
  const button = control as HTMLElement;
  const panel = $$('ir-text').find(one => one.textContent?.includes('Hidden words')) as HTMLElement;
  const before = { expanded: button.getAttribute('aria-expanded'), controls: button.getAttribute('aria-controls') === panel.id && panel.id !== '', hidden: panel.hidden };
  asked.length = 0;
  button.click();
  await tick();
  const pressed = last();
  // happy-dom does not pass a custom property down to children, so the setting goes on the atom the behaviour sits on.
  (button.closest('ir-button') as HTMLElement).style.setProperty('--motion-steady', '200ms');
  animations = 0;
  set({ more: true });
  const moved = animations;
  set({ more: false });
  screen.less = true;
  animations = 0;
  set({ more: true });
  const movedLess = animations;
  screen.less = false;
  seen['disclose'] = { before, pressed, after: { expanded: button.getAttribute('aria-expanded'), hidden: panel.hidden }, moved, movedLess };
}

// anchor-position.
{
  const card = $$('ir-card').find(one => one.textContent?.includes('A note')) as HTMLElement;
  set({ note: true });
  const open = { position: card.style.position, top: card.style.top !== '', left: card.style.left !== '' };
  set({ note: false });
  seen['anchor'] = { open, closed: card.style.position, hidden: card.hidden };

  // Closing while the box is still fading out: it stays where it was, not at the corner of the screen, until the fade ends.
  set({ note: true });
  let finish: () => void = () => {};
  const fade = { finished: new Promise<void>(done => (finish = done)) };
  Reflect.set(card, 'getAnimations', () => [fade]);
  set({ note: false });
  const held = { position: card.style.position, top: card.style.top !== '', left: card.style.left !== '' };
  finish();
  await new Promise(done => setTimeout(done, 10));
  Reflect.deleteProperty(card, 'getAnimations');
  seen['anchorFading'] = { held, after: card.style.position };
}

// mark-current.
{
  const steps = $$('ir-list ir-text p');
  const marks = (): (string | null)[] => steps.map(one => one.getAttribute('aria-current'));
  const first = marks();
  set({ step: 'three' });
  seen['mark'] = { first, after: marks() };
}

// select-one and roving-focus, on the tab set.
{
  const row = $('[role=tablist]');
  const heading = $$('ir-heading').find(one => one.textContent === 'Account');
  const controls = (): HTMLElement[] => $$('[role=tab]', row);
  const panels = (): HTMLElement[] => $$('[role=tabpanel]');
  const wired = controls().every((tab, index) => tab.getAttribute('aria-controls') === panels()[index]?.id && panels()[index]?.getAttribute('aria-labelledby') === tab.id);
  const named = document.getElementById(row.getAttribute('aria-labelledby') ?? '')?.textContent === 'Account' && heading !== undefined;
  const shown = (): string => panels().map(panel => (panel.hidden ? '-' : 'x')).join('');
  const stops = (): string => controls().map(tab => tab.getAttribute('tabindex')).join(',');
  const roles = { row: row.getAttribute('role'), tabs: controls().length, panels: panels().length, selected: controls().map(tab => tab.getAttribute('aria-selected')).join(','), shown: shown(), stops: stops(), wired, named };
  asked.length = 0;
  controls()[2]?.click();
  await tick();
  const chose = last();
  // The arrow keys move the stop and focus, raising move; the page follows.
  const keys: string[] = [];
  controls()[0]?.focus();
  for (const name of ['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) {
    asked.length = 0;
    key(document.activeElement, name);
    const moved = last();
    if (moved !== undefined) set({ tab: String(moved.args['tab']) });
    keys.push(`${name}:${String(moved?.args['tab'])}/${controls().indexOf(document.activeElement as HTMLElement) + 1}/${stops()}`);
  }
  target.setAttribute('dir', 'rtl');
  controls()[0]?.focus();
  asked.length = 0;
  key(document.activeElement, 'ArrowRight');
  const rtl = last()?.args['tab'];
  target.setAttribute('dir', 'ltr');
  set({ tab: 'people' });
  controls()[1]?.focus();
  // The chosen tab goes from the list: its neighbour is chosen, told to the page and said to a screen reader.
  asked.length = 0;
  set({ tabs: tabs.filter(tab => tab.key !== 'people') });
  await tick();
  await tick();
  const removed = {
    asked: asked.map(one => `${one.action}:${String(one.args['tab'])}`).join(' '),
    selected: controls().map(tab => tab.getAttribute('aria-selected')).join(','),
    shown: shown(),
    stops: stops(),
    focused: document.activeElement?.textContent ?? '',
    said: ($('[data-ir-announce]')?.textContent ?? '').trim(),
  };
  seen['tabs'] = { roles, chose, keys, rtl, removed };
}

// fold-when-narrow, narrow and wide.
{
  const toggle = $$('ir-button').find(one => one.textContent === 'Menu') as HTMLElement;
  const control = toggle.querySelector('button') as HTMLElement;
  const links = $$('ir-row').find(one => one.querySelector('ir-link') !== null) as HTMLElement;
  const wide = { linksHidden: links.hidden, toggleHidden: toggle.hidden, expanded: control.getAttribute('aria-expanded') };
  screen.narrow = true;
  asked.length = 0;
  for (const run of listeners) run();
  await tick();
  const folded = last();
  const narrow = { linksHidden: links.hidden, toggleHidden: toggle.hidden, expanded: control.getAttribute('aria-expanded'), controls: control.getAttribute('aria-controls') === links.id && links.id !== '' };
  asked.length = 0;
  control.click();
  await tick();
  const pressed = last();
  set({ fold: true });
  const opened = { linksHidden: links.hidden, expanded: control.getAttribute('aria-expanded') };
  asked.length = 0;
  key(links.querySelector('a'), 'Escape');
  await tick();
  seen['fold'] = { wide, folded, narrow, pressed, opened, escape: last(), focusBack: document.activeElement === control };
  screen.narrow = false;
  for (const run of listeners) run();
}

// reorder, with the keys; the page changes the list, and focus stays on the moved item.
{
  const buttons = (): HTMLElement[] => $$('ir-stack ir-button button').filter(one => ['First', 'Second', 'Third'].includes(one.textContent ?? ''));
  buttons()[0]?.focus();
  asked.length = 0;
  key(document.activeElement, 'ArrowDown', { altKey: true });
  const moved = last();
  const order = [...state.t.order];
  const [item] = order.splice(Number(moved?.args['from']) - 1, 1);
  if (item !== undefined) order.splice(Number(moved?.args['to']) - 1, 0, item);
  screen.less = true;
  animations = 0;
  set({ order });
  await tick();
  const less = animations;
  screen.less = false;
  asked.length = 0;
  key(document.activeElement, 'ArrowUp', {});
  const plainArrow = last();
  seen['reorder'] = { moved, order: buttons().map(one => one.textContent).join(','), focused: document.activeElement?.textContent, less, plainArrow: plainArrow?.action ?? null };
}

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
