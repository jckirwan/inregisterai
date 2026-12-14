/**
 * The tabs and the sortable list, compositions now (#174, 0053, 0057), drawn by the live runtime in a fake DOM (happy-dom).
 * They are held to what the coded blocks were held to: the ARIA, the keys (arrows, Home and End, right to left), a choice owned
 * by the page or kept by the block, a list changed under them, the looks on the row, held pictures, the reset a dialog asks for,
 * and for the list: the move buttons, the ends going inert in place, focus kept on the button used, the spoken place and the
 * order owned by the page or kept by the list. Run in its own process by `tabs-sortable.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const words = { label: 'Plan', moveuplabel: 'Move up', movedownlabel: 'Move down', positionlabel: 'Position', oflabel: 'of' };
const page = {
  name: 'tabs-sortable-test',
  level: 'page',
  kind: 'composition',
  route: '/tabs-sortable-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      // Kept by the tabs: no selected. Every look the coded tabs had, as steps.
      use: 'tabs',
      props: { tabs: bind('state.t.tabs'), look: 'pill', labels: 'numbered', numbertone: 'accent', numbergap: '1 sm:2', gap: '0 sm:1', tabpadding: '2 sm:3', size: 'small', face: 'code', case: 'upper', tracking: 'wider', overflow: 'scroll' },
      text: { label: 'Plan' },
      slots: {
        panels: [
          { use: 'text', key: 'a', text: { text: 'Panel a' } },
          { use: 'image', key: 'b', props: { name: 'landscape' } },
          { use: 'text', key: 'c', text: { text: 'Panel c' } },
        ],
      },
    },
    // Owned by the page: selected is given.
    { use: 'tabs', props: { tabs: bind('state.t.tabs'), selected: bind('state.t.selected') }, text: { label: 'Owned' } },
    // The plain look: underline, wrap, no numbers.
    { use: 'tabs', props: { tabs: bind('state.t.tabs') }, text: { label: 'Plain' } },
    {
      // The overlay a dialog is made of (0056) sends the reset; the composed dialog binds its resettabs to it.
      use: 'overlay',
      props: { open: bind('state.t.open'), resettabs: true },
      text: { label: 'Window' },
      slots: { body: [{ use: 'tabs', props: { tabs: bind('state.t.tabs') }, text: { label: 'Inside' } }] },
    },
    { use: 'sortable-list', props: { entries: bind('state.t.entries') }, text: words },
    { use: 'sortable-list', props: { entries: bind('state.t.entries'), order: bind('state.t.order'), movetap: 'roomy' }, text: words },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };

const tab = (key: string): { key: string; label: string } => ({ key, label: `Tab ${key}` });
const entry = (key: string): { key: string; label: string } => ({ key, label: key.toUpperCase() });
interface T {
  tabs: ReturnType<typeof tab>[];
  selected: string;
  open: boolean;
  entries: ReturnType<typeof entry>[];
  order: string[];
}
let state: { t: T } = { t: { tabs: ['a', 'b', 'c'].map(tab), selected: 'b', open: false, entries: ['a', 'b', 'c'].map(entry), order: ['c', 'a', 'b'] } };
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, state });
const set = (change: Partial<T>): void => {
  state = { t: { ...state.t, ...change } };
  drawn.update(state);
};
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
await tick();
await tick();

// Right to left, drawn on its own, at a place in its page no part of the first page has, so no two parts share an id.
const rtlPage = { ...page, name: 'tabs-rtl-test', route: '/tabs-rtl-test', composition: [...page.composition.map(() => ({ use: 'text', text: { text: '-' } })), page.composition[2]] };
const rtl = document.createElement('div');
document.body.append(rtl);
drawPage(rtl, { definition: { ...definition, entries: { ...definition.entries, [rtlPage.name]: rtlPage } } as never, page: rtlPage.name, state });
// The page marks its own direction from its language when drawn, so the test turns it round afterwards.
rtl.setAttribute('dir', 'rtl');
await tick();

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
const lists = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>('[role=tablist]')];
const tabsOf = (list: HTMLElement | undefined): HTMLElement[] => [...(list?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
const chosen = (list: HTMLElement | undefined): string => tabsOf(list).map(one => one.getAttribute('aria-selected')).join(',');
const panelsOf = (list: HTMLElement | undefined): HTMLElement[] => tabsOf(list).map(one => document.getElementById(one.getAttribute('aria-controls') ?? '') as HTMLElement);
const shown = (list: HTMLElement | undefined): string => panelsOf(list).map(panel => (panel?.hidden === true ? '-' : 'x')).join('');
const key = (on: Element | undefined, name: string, more: KeyboardEventInit = {}): void => void on?.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));
const seen: Record<string, unknown> = {};

{
  const [own] = lists();
  const name = document.getElementById(own?.getAttribute('aria-labelledby') ?? '');
  const panels = panelsOf(own);
  seen['tabsAria'] = {
    name: name?.textContent?.trim(),
    roles: tabsOf(own).map(one => one.getAttribute('role')).join(','),
    selected: chosen(own),
    stops: tabsOf(own).map(one => one.getAttribute('tabindex')).join(','),
    panels: panels.map(panel => `${panel?.getAttribute('role')}:${panel?.getAttribute('tabindex')}:${panel?.getAttribute('aria-labelledby') === tabsOf(own)[panels.indexOf(panel)]?.id}`).join(','),
    shown: shown(own),
    words: tabsOf(own).map(one => one.textContent?.trim()).join(','),
    // A lazy picture in a hidden panel waits until its panel is shown.
    held: panels[1]?.querySelector('img')?.hasAttribute('src') === false,
  };
  const row = own?.closest('ir-row') ?? own;
  seen['tabsLooks'] = {
    row: classes(row).filter(one => /tabs-numbered|overflow-x-auto|flex-nowrap|ir-tabpadding|ir-numbergap|ir-numbertone|ir-gap|bg-ir-highlight|border-ir-line/.test(one)),
    buttons: [...(row?.querySelectorAll('ir-button') ?? [])].map(button => [button.getAttribute('case'), button.getAttribute('tracking'), button.getAttribute('face'), button.getAttribute('size')].join(':')),
    // The face is drawn on each real tab.
    faces: tabsOf(own).map(one => classes(one).filter(name => name.startsWith('ir-face-')).join(' ')),
    scroll: classes(row).filter(one => one === 'ir:[&>*]:shrink-0' || one === 'ir:[&_button]:whitespace-nowrap'),
    plain: classes(lists()[2]).filter(one => /tabs-numbered|overflow-x-auto|flex-wrap|bg-ir-highlight|border-ir-line/.test(one)),
  };

  // A picture in a hidden panel holds its address, and one drawn again while hidden is held too; shown, it loads.
  const pictureIn = (panel: HTMLElement | undefined): { src: boolean; held: boolean } => ({ src: panel?.querySelector('img')?.hasAttribute('src') === true, held: panel?.querySelector('img')?.hasAttribute('data-ir-src') === true });
  const hiddenBefore = pictureIn(panelsOf(own)[1]);
  panelsOf(own)[1]?.querySelector('ir-image')?.setAttribute('fit', 'contain');
  await tick();
  const hiddenRedrawn = pictureIn(panelsOf(own)[1]);
  seen['tabsPictures'] = { hiddenBefore, hiddenRedrawn };

  // The keys: Right, Left, End and Home move and choose at once, and the ends wrap round. Focus follows.
  const heard: unknown[] = [];
  own?.closest('ir-stack')?.addEventListener('change', event => heard.push((event as CustomEvent).detail));
  const walk: string[] = [];
  tabsOf(own)[0]?.focus();
  for (const name of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home']) {
    key(document.activeElement ?? undefined, name);
    await tick();
    walk.push(`${chosen(own)}|${tabsOf(own).indexOf(document.activeElement as HTMLElement)}`);
  }
  tabsOf(own)[2]?.click();
  await tick();
  seen['tabsKeys'] = { walk, clicked: chosen(own), shown: shown(own), heard: heard.slice(-1), shownPicture: pictureIn(panelsOf(own)[1]) };
}

{
  const owned = lists()[1];
  const start = chosen(owned);
  tabsOf(owned)[2]?.click();
  await tick();
  const clicked = chosen(owned);
  set({ selected: 'c' });
  await tick();
  const followed = chosen(owned);
  // The chosen tab goes from the list: the one now in its place is chosen.
  set({ tabs: ['a', 'b', 'd'].map(tab), selected: 'c' });
  await tick();
  const gone = { owned: chosen(lists()[1]), own: chosen(lists()[0]), words: tabsOf(lists()[0]).map(one => one.textContent?.trim()).join(',') };
  set({ tabs: ['d', 'a', 'b'].map(tab), selected: 'a' });
  await tick();
  seen['tabsOwned'] = { start, clicked, followed, gone, reordered: `${tabsOf(lists()[1]).map(one => one.textContent?.trim()).join(',')}|${chosen(lists()[1])}` };
  set({ tabs: ['a', 'b', 'c'].map(tab), selected: 'b' });
  await tick();
}

{
  const list = rtl.querySelector<HTMLElement>('[role=tablist]') ?? undefined;
  const walk: string[] = [];
  tabsOf(list)[0]?.focus();
  for (const name of ['ArrowLeft', 'ArrowRight', 'ArrowRight']) {
    key(document.activeElement ?? undefined, name);
    await tick();
    walk.push(chosen(list));
  }
  seen['tabsRtl'] = walk;
}

{
  // A dialog that resets its tabs opens on the first tab each time.
  set({ open: true });
  await tick();
  const inside = (): HTMLElement | undefined => target.querySelector('ir-overlay')?.querySelector<HTMLElement>('[role=tablist]') ?? undefined;
  tabsOf(inside())[2]?.click();
  await tick();
  const picked = chosen(inside());
  set({ open: false });
  await tick();
  set({ open: true });
  await tick();
  await tick();
  seen['tabsReset'] = { picked, after: chosen(inside()) };
  set({ open: false });
  await tick();
}

const sortables = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>('ir-list[role=list]')];
const itemsOf = (list: HTMLElement | undefined): string => [...(list?.querySelectorAll(':scope > [role=listitem]') ?? [])].map(one => one.querySelector('ir-text')?.getAttribute('text')).join(',');
const moves = (list: HTMLElement | undefined): HTMLElement[] => [...(list?.querySelectorAll<HTMLElement>('ir-icon-button[move]') ?? [])];
const reach = (list: HTMLElement | undefined): string => moves(list).map(one => (one.hasAttribute('inert') ? '-' : one.getAttribute('move')?.charAt(0))).join('');
const spoken = (list: HTMLElement | undefined): string => list?.closest('ir-stack')?.querySelector('ir-announce')?.getAttribute('text') ?? '';
const focusedMove = (): string => {
  const host = (document.activeElement as HTMLElement | null)?.closest('ir-icon-button');
  return host === null || host === undefined ? 'none' : (host.getAttribute('label') ?? '');
};

{
  const [own] = sortables();
  const name = document.getElementById(own?.getAttribute('aria-labelledby') ?? '');
  const heard: unknown[] = [];
  own?.addEventListener('reorder', event => heard.push((event as CustomEvent).detail));
  seen['sortableStart'] = {
    name: name?.textContent?.trim(),
    items: itemsOf(own),
    roles: [...(own?.children ?? [])].every(one => one.getAttribute('role') === 'listitem'),
    labels: moves(own).map(one => one.getAttribute('label')).join(','),
    reach: reach(own),
    // Without movetap the move buttons are compact; the second list's are roomy.
    taps: `${moves(own)[0]?.getAttribute('tap')}|${moves(sortables()[1])[0]?.getAttribute('tap')}`,
    symbols: moves(own).slice(0, 2).map(one => one.querySelector('.ir\\:rotate-180') !== null).join(','),
  };
  // A press on the first item's move down button: the list keeps its own order, focus stays on that button.
  const down = moves(own)[1];
  down?.querySelector('button')?.focus();
  down?.querySelector('button')?.click();
  await tick();
  await tick();
  const afterPress = { items: itemsOf(own), reach: reach(own), focus: focusedMove(), spoken: spoken(own), heard: heard.at(-1) };
  // Pressed again it reaches the end: that button goes inert in its place, and focus moves to the same item's move up.
  (document.activeElement as HTMLElement | null)?.click();
  await tick();
  await tick();
  const atEnd = { items: itemsOf(own), reach: reach(own), focus: focusedMove(), spoken: spoken(own) };
  // Alt with Up on a move button moves its item, and keeps focus on it.
  key(document.activeElement ?? undefined, 'ArrowUp', { altKey: true });
  await tick();
  await tick();
  const byKey = { items: itemsOf(own), focus: focusedMove(), spoken: spoken(own) };
  // The page changes its entries: a new one comes after, one that went is gone, and the person's order is kept.
  set({ entries: ['a', 'c', 'd'].map(entry) });
  await tick();
  seen['sortableMoves'] = { afterPress, atEnd, byKey, changed: itemsOf(own), reachChanged: reach(own) };
}

{
  const owned = sortables()[1];
  const heard: unknown[] = [];
  owned?.addEventListener('reorder', event => heard.push((event as CustomEvent).detail));
  const start = itemsOf(owned);
  moves(owned)[1]?.querySelector('button')?.click();
  await tick();
  const asked = itemsOf(owned);
  set({ order: (heard.at(-1) as { order: string[] } | undefined)?.order ?? [] });
  await tick();
  seen['sortableOwned'] = { start, asked, heard: heard.at(-1), followed: itemsOf(owned) };
}

seen['errors'] = errors;
console.log(JSON.stringify(seen));
process.exit(0);
