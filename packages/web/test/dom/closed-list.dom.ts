/**
 * The behaviours that finish the closed list of 0053 (0165), each on the recipe that uses it, drawn by the live runtime in a fake
 * DOM (happy-dom), which lays nothing out: what needs widths and places is held in a real browser by `bun run keys`. Run in its own
 * process by `closed-list.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'HTMLAnchorElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'HTMLFormElement', 'SVGElement', 'DocumentFragment', 'File', 'DataTransfer'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition } = await import('../../src/definition.ts');

const wait = (ms = 15): Promise<void> => new Promise(done => setTimeout(done, ms));
/** What the recipe on the page said to it, in order. */
let heard: string[] = [];
const draw = async (composition: readonly object[], events: Readonly<Record<string, readonly string[]>> = {}): Promise<HTMLElement> => {
  heard = [];
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  // The page answers each event of its first block with an action, which is how a page hears a recipe.
  const on = Object.fromEntries(Object.entries(events).map(([event, fields]) => [event, { action: `said.${event}`, args: Object.fromEntries(fields.map(one => [one, { $bind: `event.${one}` }])) }]));
  const page = { name: 'closed-list', level: 'page', kind: 'composition', route: '/here', purpose: 'Test page.', frame: 'plain', composition: composition.map((one, index) => (index === 0 ? { ...one, on } : one)) };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, 'closed-list': page } } as never, page: 'closed-list', onAction: ({ action, args }) => void heard.push(`${action.slice(5)} ${Object.values(args).map(one => JSON.stringify(one)).join(' ')}`.trim()) });
  await wait();
  return host;
};
const said = (): string[] => heard.splice(0);
/** What a control is called: the name it is given, else its words. */
const nameOf = (one: Element): string => (one.getAttribute('aria-label') ?? one.textContent ?? '').trim();
const at = (): string => {
  const one = document.activeElement;
  return one === null || one === document.body ? '(nothing)' : `${one.localName}:${nameOf(one) || (one as HTMLInputElement).name || ''}`;
};
const key = async (name: string, more: object = {}): Promise<void> => {
  document.activeElement?.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true, ...more }) as never);
  await wait();
};
const button = (host: HTMLElement, words: string): HTMLButtonElement => [...host.querySelectorAll('button')].find(one => nameOf(one) === words) as HTMLButtonElement;
const press = async (one: HTMLElement): Promise<void> => {
  one.focus();
  one.click();
  await wait();
};
const type = async (one: HTMLInputElement | HTMLTextAreaElement, words: string): Promise<void> => {
  one.focus();
  one.value = words;
  one.dispatchEvent(new window.Event('input', { bubbles: true }) as never);
  await wait();
};
const seen: Record<string, unknown> = {};

/** One recipe at a time, so what one gets wrong does not hide the rest. */
const part = async (run: () => Promise<void>): Promise<void> => {
  try {
    await run();
  } catch (problem) {
    errors.push(problem instanceof Error ? (problem.stack ?? problem.message) : String(problem));
  }
};

// tree-keys
await part(async () => {
  const leaf = (value: string, more: object = {}): object => ({ use: 'tree-leaf', props: { value, ...more }, text: { label: value }, on: { pick: { action: 'said.pick', args: { value: { $bind: 'event.value' } } } } });
  const host = await draw([{ use: 'tree', text: { label: 'Files' }, slots: { items: [{ use: 'tree-branch', text: { label: 'docs' }, slots: { items: [leaf('guide'), { use: 'tree-branch', text: { label: 'old' }, slots: { items: [leaf('notes')] } }] } }, leaf('readme', { current: true })] } }]);
  const tree = host.querySelector('[role=tree]') as HTMLElement;
  const show = (words: string): string => {
    const one = button(host, words);
    return ['role', 'aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded', 'tabindex', 'aria-current'].map(name => one.getAttribute(name) ?? '-').join(' ');
  };
  const first = { name: document.getElementById(tree.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(), docs: show('docs'), guide: show('guide'), notes: show('notes'), readme: show('readme'), groups: tree.querySelectorAll('[role=group]').length };
  button(host, 'readme').focus();
  const path: string[] = [];
  for (const one of ['ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Home', 'End', 'd']) {
    await key(one);
    path.push(`${one} ${at()}`);
  }
  const stops = [...tree.querySelectorAll('[tabindex="0"]')].length;
  await press(button(host, 'guide'));
  seen['tree'] = { first, path, stops, open: button(host, 'old').getAttribute('aria-expanded'), picked: said() };
});

// tick-range
await part(async () => {
  const rows = ['a', 'b', 'c', 'd'].map(one => ({ key: one, name: one }));
  const host = await draw([{ use: 'data-grid', props: { selectable: true, columns: [{ key: 'name', label: 'Name' }], rows }, text: { caption: 'Rows', selectalllabel: 'All', selectlabel: 'Pick', pagesword: 'of', previouslabel: 'Previous', nextlabel: 'Next', previousreason: 'First page', nextreason: 'Last page' } }]);
  const boxes = (): HTMLInputElement[] => [...host.querySelectorAll<HTMLInputElement>('tbody input[type=checkbox]')];
  const click = async (index: number, shiftKey = false): Promise<string> => {
    boxes()[index]?.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, shiftKey }) as never);
    boxes()[index]?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }) as never);
    await wait();
    return boxes().map(one => (one.checked ? 1 : 0)).join('');
  };
  seen['range'] = [await click(0), await click(2, true), await click(1, true), await click(3)];
});

// tag-entry and remove-item
await part(async () => {
  const host = await draw([{ use: 'tag-field', props: { name: 'tag', field: 'tags' }, text: { label: 'Tags', hint: 'Press Enter', removelabel: 'Remove', removed: 'Removed' } }], { add: ['entries'], drop: ['tag'] });
  const field = host.querySelector('input') as HTMLInputElement;
  const tags = (): string[] => [...host.querySelectorAll('ir-tag button')].map(nameOf);
  await type(field, 'red');
  await key('Enter');
  const one = { tags: tags(), field: field.value, said: said() };
  for (const word of ['blue', 'red', 'green']) {
    await type(field, word);
    await key(',');
  }
  const three = tags();
  said();
  await key('Backspace');
  const back = at();
  await key('Delete');
  const afterLast = { tags: tags(), at: at(), said: said() };
  await press(button(host, 'Remove red'));
  const afterFirst = { tags: tags(), at: at() };
  await key('Backspace');
  seen['tags'] = { one, three, back, afterLast, afterFirst, none: { tags: tags(), at: at() } };
});

// open-context
await part(async () => {
  const item = (label: string): object => ({ use: 'button', props: { emphasis: 'text' }, text: { label } });
  const host = await draw([{ use: 'context-menu', text: { label: 'Actions' }, slots: { body: [{ use: 'text', text: { text: 'report.pdf' } }, { use: 'link', props: { to: '/x' }, text: { label: 'Open' } }], items: [item('Rename'), item('Delete')] } }]);
  const shown = (): boolean => (host.querySelector('[role=menu]') as HTMLElement).closest('[hidden]') === null;
  const words = [...host.querySelectorAll('p')].find(one => one.textContent === 'report.pdf') as HTMLElement;
  const ask = async (on: Element): Promise<{ held: boolean; shown: boolean; at: string }> => {
    const event = new window.MouseEvent('contextmenu', { bubbles: true, composed: true, cancelable: true });
    on.dispatchEvent(event as never);
    await wait();
    return { held: event.defaultPrevented, shown: shown(), at: at() };
  };
  const link = await ask(host.querySelector('a') as Element);
  button(host, 'Actions').focus();
  const second = await ask(words);
  await key('Escape');
  const closed = { shown: shown(), at: at() };
  await key('F10', { shiftKey: true });
  const byKey = shown();
  await key('Escape');
  const touch = (name: string): void => void words.dispatchEvent(new window.PointerEvent(name, { bubbles: true, composed: true, pointerType: 'touch', clientX: 5, clientY: 5 }) as never);
  touch('pointerdown');
  await wait(100);
  touch('pointerup');
  await wait(500);
  const tap = shown();
  touch('pointerdown');
  await wait(560);
  const hold = shown();
  touch('pointerup');
  words.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }) as never);
  await wait();
  seen['context'] = { link, second, closed, byKey, tap, hold, after: shown() };
});

// fold-overflow: three of five fit, and two once the menu takes its room
await part(async () => {
  const tops = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetTop');
  let room = 5;
  Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      const row = this.parentElement;
      if (this.localName !== 'ir-button' || row === null || row.localName !== 'ir-row') return 0;
      const more = (row.parentElement?.lastElementChild as HTMLElement).hidden ? 0 : 1;
      return [...row.children].indexOf(this) < room - more ? 0 : 40;
    },
  });
  const entries = ['a', 'b', 'c', 'd', 'e'].map(one => ({ key: one, label: `Do ${one}` }));
  const host = await draw([{ use: 'action-row', props: { entries }, text: { morelabel: 'More' } }], { pick: ['key'] });
  const row = host.querySelector('ir-row ir-row') as HTMLElement;
  const state = (): object => ({ row: [...row.children].filter(one => !(one as HTMLElement).hidden).map(one => one.textContent?.trim()), more: !(row.nextElementSibling as HTMLElement).hidden, menu: [...host.querySelectorAll('[role=menu] button')].map(one => one.textContent?.trim()) });
  await wait(40);
  const all = state();
  room = 3;
  const again = await (async () => {
    const next = await draw([{ use: 'action-row', props: { entries }, text: { morelabel: 'More' } }], { pick: ['key'] });
    await wait(40);
    const inner = next.querySelector('ir-row ir-row') as HTMLElement;
    const now = { row: [...inner.children].filter(one => !(one as HTMLElement).hidden).map(one => one.textContent?.trim()), more: !(inner.nextElementSibling as HTMLElement).hidden, menu: [...next.querySelectorAll('[role=menu] button')].map(one => one.textContent?.trim()) };
    await press(button(next, 'More'));
    await press([...next.querySelectorAll<HTMLElement>('[role=menu] button')][0] as HTMLElement);
    return { ...now, picked: said() };
  })();
  if (tops === undefined) Reflect.deleteProperty(window.HTMLElement.prototype, 'offsetTop');
  else Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', tops);
  seen['fold'] = { all, again };
});

// pan-zoom
await part(async () => {
  const host = await draw([{ use: 'zoom-picture', props: { name: 'landscape' }, text: { label: 'Plan', inlabel: 'Larger', outlabel: 'Smaller', resetlabel: 'Whole' } }]);
  const frame = host.querySelector('ir-ratio-box') as HTMLElement;
  const drawn = (): string => (frame.firstElementChild as HTMLElement).style.transform.replace(/\d+\.\d+/g, part => String(Math.round(Number(part) * 10) / 10));
  const start = { role: frame.getAttribute('role'), name: frame.getAttribute('aria-label'), stop: frame.tabIndex, drawn: drawn() };
  await press(button(host, 'Larger'));
  await press(button(host, 'Larger'));
  const larger = drawn();
  frame.focus();
  await key('ArrowRight');
  const moved = drawn();
  for (let one = 0; one < 9; one += 1) await key('ArrowRight');
  const edge = drawn();
  await key('-');
  const smaller = drawn();
  await key('0');
  seen['zoom'] = { start, larger, moved, edge, smaller, whole: drawn() };
});

// move-between
await part(async () => {
  const lanes = ['todo', 'doing', 'done'].map(one => ({ key: one, label: one }));
  const entries = [{ key: 'x', label: 'Paint', lane: 'todo' }, { key: 'y', label: 'Sand', lane: 'todo' }, { key: 'z', label: 'Plan', lane: 'done' }];
  const host = await draw([{ use: 'board', props: { lanes, entries }, text: { backlabel: 'Back', onlabel: 'On', movedlabel: 'Moved to' } }], { move: ['key', 'from', 'to'] });
  const state = (): string => [...host.querySelectorAll('ir-list')].map(list => [...list.querySelectorAll('p')].map(one => one.textContent).join('+')).join('|');
  const first = { state: state(), back: button(host, 'Back Paint') === undefined, on: button(host, 'On Plan') === undefined };
  await press(button(host, 'On Paint'));
  const on = { state: state(), at: at() };
  await key('ArrowRight', { altKey: true });
  const byKey = { state: state(), at: at() };
  await press(button(host, 'Back Paint'));
  await press(button(host, 'Back Paint'));
  seen['board'] = { first, on, byKey, home: { state: state(), at: at() }, moves: said().filter((one, index, all) => all.indexOf(one) === index) };
});

// resize-parts
await part(async () => {
  const host = await draw([{ use: 'split-view', text: { label: 'Width', narrowerlabel: 'Narrower', widerlabel: 'Wider' }, slots: { start: [{ use: 'text', text: { text: 'List' } }], end: [{ use: 'text', text: { text: 'Thing' } }] } }], { resize: ['size'] });
  const bar = host.querySelector('[role=separator]') as HTMLElement;
  const start = (host.querySelector('ir-row') as HTMLElement).firstElementChild as HTMLElement;
  const now = (): string => `${bar.getAttribute('aria-valuenow')} ${start.style.flex}`;
  const first = { tag: bar.localName, name: nameOf(bar), now: now(), least: bar.getAttribute('aria-valuemin'), most: bar.getAttribute('aria-valuemax'), sizes: document.getElementById(bar.getAttribute('aria-controls') ?? '') === start };
  bar.focus();
  await key('ArrowRight');
  const wider = now();
  await key('Home');
  const least = now();
  await key('ArrowLeft');
  const held = now();
  await press(button(host, 'Wider'));
  seen['split'] = { first, wider, least, held, button: now() };
});

// count-left
await part(async () => {
  const host = await draw([{ use: 'counted-text-area', props: { field: 'm', name: 'm', most: 10, value: 'abc' }, text: { label: 'Message', leftword: 'left', overword: 'too many', nearsaid: 'Few left', oversaid: 'Too many' } }]);
  const area = host.querySelector('textarea') as HTMLTextAreaElement;
  const read = (): object => ({ words: [...host.querySelectorAll('ir-text, ir-field-error')].map(one => one.textContent?.trim()).filter(one => one !== ''), said: host.querySelector('output')?.textContent?.trim(), invalid: area.getAttribute('aria-invalid') });
  const first = read();
  await type(area, 'abcdefghi');
  const near = read();
  await type(area, 'abcdefghijkl');
  seen['count'] = { first, near, over: read() };
});

// hold-unsaved
await part(async () => {
  const host = await draw([{ use: 'edit-form', text: { savelabel: 'Save', unsaved: 'Not saved', asktitle: 'Leave?', askwords: 'Lost', leavelabel: 'Leave', staylabel: 'Stay' }, slots: { body: [{ use: 'text-field', props: { name: 'n' }, text: { label: 'Name' } }, { use: 'link', props: { to: '/other' }, text: { label: 'Other' } }, { use: 'link', props: { to: '#part' }, text: { label: 'Part' } }] } }], { save: [] });
  const link = (words: string): HTMLAnchorElement => [...host.querySelectorAll('a')].find(one => one.textContent?.trim() === words) as HTMLAnchorElement;
  const go = async (one: HTMLElement): Promise<boolean> => {
    const event = new window.MouseEvent('click', { bubbles: true, composed: true, cancelable: true });
    // Nothing in this fake page should load another one: the page hears the press last and holds what the behaviour let go.
    let held = false;
    const last = (heard: Event): void => {
      held = heard.defaultPrevented;
      heard.preventDefault();
    };
    window.addEventListener('click', last as never);
    one.dispatchEvent(event as never);
    window.removeEventListener('click', last as never);
    await wait();
    return held || event.cancelBubble;
  };
  const unload = (): boolean => {
    const event = new window.Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const field = host.querySelector('input') as HTMLInputElement;
  const window_ = (): boolean => (host.querySelector('dialog') as HTMLDialogElement).open;
  const clean = { unload: unload(), words: host.textContent?.includes('Not saved') };
  await type(field, 'New');
  const dirty = { unload: unload(), words: host.textContent?.includes('Not saved') };
  const part = { held: await go(link('Part')), asks: window_() };
  const other = { held: await go(link('Other')), asks: window_(), to: link('Leave').getAttribute('href') };
  await press(button(host, 'Stay'));
  const stayed = { asks: window_(), unload: unload() };
  (host.querySelector('form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }) as never);
  await wait();
  const saved = { unload: unload(), said: said() };
  await type(field, 'Newer');
  await go(link('Other'));
  await go(link('Leave'));
  seen['unsaved'] = { clean, dirty, part, other, stayed, saved, left: { unload: unload() } };
});

// mark-in-view
await part(async () => {
  const section = (anchor: string): object => ({ use: 'region', props: { kind: 'section', anchor }, text: { label: anchor }, slots: { main: [{ use: 'text', text: { text: anchor } }] } });
  const tops: Record<string, number> = { one: 0, two: 900, three: 1800 };
  let scroll = 0;
  let told: (() => void) | undefined;
  Reflect.set(globalThis, 'IntersectionObserver', class {
    constructor(callback: () => void) {
      told = callback;
    }
    observe(): void {
      queueMicrotask(() => told?.());
    }
    disconnect(): void {}
  });
  const box = window.HTMLElement.prototype.getBoundingClientRect;
  window.HTMLElement.prototype.getBoundingClientRect = function (this: { id: string }) {
    return { top: (tops[this.id] ?? 0) - scroll, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as never;
  };
  const host = await draw([{ use: 'page-contents', props: { entries: ['one', 'two', 'three'].map(one => ({ to: `#${one}`, label: one })) }, text: { label: 'On this page' } }, section('one'), section('two'), section('three')]);
  const marks = (): string => [...host.querySelectorAll('nav a')].map(one => one.getAttribute('aria-current') ?? '-').join(' ');
  const first = marks();
  scroll = 800;
  told?.();
  const second = marks();
  scroll = 1700;
  told?.();
  seen['inView'] = { first, second, last: marks() };
  window.HTMLElement.prototype.getBoundingClientRect = box;
  Reflect.deleteProperty(globalThis, 'IntersectionObserver');
});

// time-left
await part(async () => {
  const host = await draw([{ use: 'time-limit', props: { active: true, seconds: 2, warn: 1 }, text: { title: 'Ending', leftword: 'seconds left', morelabel: 'More time' } }], { more: [], done: [] });
  const shown = (): boolean => button(host, 'More time') !== undefined;
  const first = shown();
  await wait(1150);
  const warned = { shown: shown(), words: host.textContent?.includes('1 seconds left') };
  await press(button(host, 'More time'));
  const more = { shown: shown(), said: said() };
  await wait(2150);
  seen['time'] = { first, warned, more, done: { shown: shown(), said: said() } };
});

// full-screen and keep-awake
await part(async () => {
  let full: Element | null = null;
  Object.defineProperty(window.document, 'fullscreenEnabled', { configurable: true, value: true });
  Object.defineProperty(window.document, 'fullscreenElement', { configurable: true, get: () => full });
  const change = (to: Element | null): Promise<void> => {
    full = to;
    window.document.dispatchEvent(new window.Event('fullscreenchange'));
    return Promise.resolve();
  };
  Reflect.set(window.HTMLElement.prototype, 'requestFullscreen', function (this: Element) {
    return change(this);
  });
  Reflect.set(window.document, 'exitFullscreen', () => change(null));
  const locks: { released: boolean }[] = [];
  let refuse = false;
  Object.defineProperty(window.navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: () => {
        if (refuse) return Promise.reject(new Error('refused'));
        const lock = { released: false, addEventListener() {}, release() { lock.released = true; return Promise.resolve(); } };
        locks.push(lock);
        return Promise.resolve(lock);
      },
    },
  });
  const stage = [{ use: 'stage', text: { fulllabel: 'Full screen', smalllabel: 'Leave full screen', awakelabel: 'Keep on' }, slots: { body: [{ use: 'text', text: { text: 'Step 1' } }] } }];
  const host = await draw(stage);
  await press(button(host, 'Full screen'));
  const big = { inside: (full as Element | null)?.contains(button(host, 'Leave full screen')), words: button(host, 'Leave full screen') !== undefined };
  await change(null);
  await wait();
  const small = button(host, 'Full screen') !== undefined;
  const pressed = (): string | null => button(host, 'Keep on').getAttribute('aria-pressed');
  await press(button(host, 'Keep on'));
  const on = { pressed: pressed(), held: locks.length };
  await press(button(host, 'Keep on'));
  const off = { pressed: pressed(), released: locks[0]?.released };
  refuse = true;
  await press(button(host, 'Keep on'));
  const refused = pressed();
  Object.defineProperty(window.document, 'fullscreenEnabled', { configurable: true, value: false });
  const without = await draw(stage);
  seen['stage'] = { big, small, on, off, refused, without: (button(without, 'Full screen').closest('ir-button') as HTMLElement).hidden };
});

// keep-apart
await part(async () => {
  const host = await draw([{ use: 'range-slider', props: { lowname: 'a', highname: 'b', low: 20, high: 60, min: 0, max: 100, apart: 5 }, text: { label: 'Price', lowlabel: 'Lowest', highlabel: 'Highest', toword: 'to', unit: 'euros' } }], { change: ['low', 'high'] });
  const [low, high] = [...host.querySelectorAll('input')] as [HTMLInputElement, HTMLInputElement];
  const words = (): string => host.querySelector('ir-text')?.textContent?.trim() ?? '';
  const first = words();
  const slide = async (one: HTMLInputElement, to: string): Promise<string> => {
    one.value = to;
    one.dispatchEvent(new window.Event('input', { bubbles: true }) as never);
    one.dispatchEvent(new window.Event('change', { bubbles: true }) as never);
    await wait();
    return `${low.value} ${high.value} ${words()}`;
  };
  seen['apart'] = { first, past: await slide(low, '90'), under: await slide(high, '10'), free: await slide(low, '10'), said: said().at(-1) };
});

// edit-keys
await part(async () => {
  const host = await draw([{ use: 'inline-edit', props: { name: 'title', value: 'Old' }, text: { label: 'Title', editlabel: 'Change', savelabel: 'Save', cancellabel: 'Cancel' } }], { save: ['value'] });
  await press(button(host, 'Change Old'));
  const field = (): HTMLInputElement | null => host.querySelector('input');
  const open = { at: at(), chosen: [field()?.selectionStart, field()?.selectionEnd] };
  await key('Escape');
  const gone = { field: field() === null, at: at(), said: said() };
  await press(button(host, 'Change Old'));
  await type(field() as HTMLInputElement, 'New');
  await key('Enter');
  const saved = { field: field() === null, at: at(), said: said() };
  await press(button(host, 'Change Old'));
  await type(field() as HTMLInputElement, 'Newer');
  await press(button(host, 'Save'));
  seen['edit'] = { open, gone, saved, byButton: { said: said(), at: at() } };
});

// drop-files
await part(async () => {
  const host = await draw([{ use: 'drop-zone', props: { name: 'f', accept: 'image/*,.pdf' }, text: { label: 'Photo', hint: 'Or drop it', refused: 'Only a picture' } }], { change: ['value'] });
  const card = host.querySelector('ir-card') as HTMLElement;
  const input = host.querySelector('input') as HTMLInputElement;
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: null });
  const carry = async (kind: string, on: Element, files: readonly File[] = []): Promise<boolean> => {
    const event = new window.Event(kind, { bubbles: true, composed: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
    Object.defineProperty(event, 'relatedTarget', { value: null });
    on.dispatchEvent(event as never);
    await wait();
    return event.defaultPrevented;
  };
  const file = (name: string, kind: string): File => new File(['x'], name, { type: kind });
  await carry('dragover', card);
  const over = card.getAttribute('picked');
  await carry('drop', card, [file('a.png', 'image/png'), file('b.png', 'image/png')]);
  const dropped = { names: [...(input.files ?? [])].map(one => one.name), said: said().at(-1), over: card.getAttribute('picked'), refused: host.textContent?.includes('Only a picture') };
  await carry('drop', card, [file('c.txt', 'text/plain')]);
  const wrong = { names: [...(input.files ?? [])].map(one => one.name), refused: host.textContent?.includes('Only a picture') };
  seen['drop'] = { over, dropped, wrong, beside: await carry('drop', document.body, [file('d.png', 'image/png')]), kept: [...(input.files ?? [])].map(one => one.name) };
});

// gather-errors
await part(async () => {
  const field = (name: string): object => ({ use: 'text-field', props: { name, required: true }, text: { label: name, invalid: `${name} is needed` } });
  const host = await draw([{ use: 'checked-form', text: { wrongtitle: 'Look again', sendlabel: 'Send' }, slots: { body: [field('Name'), field('Town')] } }], { send: [] });
  const fields = [...host.querySelectorAll('input')];
  const list = (): string[] => [...host.querySelectorAll('ir-list button')].map(one => one.textContent?.trim() ?? '');
  const fail = async (): Promise<void> => {
    // After a person's press the browser runs what is waiting between one field and the next, so it does here.
    for (const one of fields) {
      if (!one.validity.valid) one.dispatchEvent(new window.Event('invalid', { cancelable: true }) as never);
      await Promise.resolve();
    }
    await wait();
  };
  await fail();
  const refused = { list: list(), at: document.activeElement === host.querySelector('ir-card'), invalid: fields.map(one => one.getAttribute('aria-invalid')) };
  await press(host.querySelectorAll<HTMLElement>('ir-list button')[1] as HTMLElement);
  const picked = document.activeElement === fields[1];
  await type(fields[1] as HTMLInputElement, 'Leeds');
  const fixed = { invalid: fields.map(one => one.getAttribute('aria-invalid')), list: list().length };
  await type(fields[0] as HTMLInputElement, 'Ada');
  (host.querySelector('form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }) as never);
  await wait();
  seen['gather'] = { refused, picked, fixed, sent: { list: list(), said: said() } };
});

// show-added, in a list the page gives more to
await part(async () => {
  const { behaviour } = await import('../../src/behaviours/show-added.ts');
  const items = ['a', 'b'].map(one => document.createElement('p'));
  const list = document.createElement('div');
  const more = document.createElement('button');
  more.id = 'more';
  document.body.replaceChildren(list, more);
  list.append(...items);
  const attached = behaviour.attach({ element: list, items: () => [...list.children].map((element, index) => ({ element, control: element, key: String(index) })) } as never);
  attached.update({ more: 'more' });
  const add = async (kind: string): Promise<HTMLElement> => {
    const one = document.createElement(kind);
    if (kind === 'a') one.setAttribute('href', '/x');
    list.append(one);
    attached.itemsChanged?.({ removed: [], added: [String(list.children.length - 1)] });
    await wait();
    return one;
  };
  more.focus();
  await add('p');
  const byItself = document.activeElement === more;
  more.dispatchEvent(new window.Event('press') as never);
  const words = await add('p');
  const onWords = document.activeElement === words;
  more.focus();
  const stop = words.hasAttribute('tabindex');
  more.dispatchEvent(new window.Event('press') as never);
  const holder = await add('p');
  void holder;
  seen['added'] = { byItself, onWords, stop };
  attached.detach();
});

// The recipe with no behaviour, and the one with two that press a button
await part(async () => {
  const host = await draw([{ use: 'show-password', props: { name: 'p', autocomplete: 'new-password' }, text: { label: 'Password', showlabel: 'Show' } }]);
  const field = host.querySelector('input') as HTMLInputElement;
  await type(field, 'secret');
  const hidden = field.type;
  await press(button(host, 'Show'));
  seen['password'] = { hidden, shown: field.type, kept: field.value, same: field === host.querySelector('input') };
});

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
