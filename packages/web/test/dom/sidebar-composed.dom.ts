/**
 * The sidebar composed (0057): a stack with the side or rail look, a button with the disclose behaviour, and a navigation
 * region with the side look holding sidebar-group compositions, each a list named by its heading. Drawn by the live runtime in
 * a fake DOM (happy-dom) on a wide and a narrow screen, and on a server. Held to what the coded sidebar did: its groups and
 * their names, the current page, the fold to a rail and back, how it starts, Escape, its tap step, its print mark, and a redraw
 * that keeps every element. Run in its own process by `sidebar-composed.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const narrow = process.argv.includes('--narrow');
const window = new Window({ url: 'http://localhost/elsewhere', width: narrow ? 360 : 1280, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
// The screen is measured by its width, as a browser does.
Reflect.set(window, 'matchMedia', (query: string) => {
  const least = /min-width:\s*([\d.]+)rem/.exec(query);
  const matches = least === null ? false : (narrow ? 360 : 1280) >= Number(least[1]) * 16;
  return { matches, media: query, addEventListener() {}, removeEventListener() {} };
});
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const link = (to: string, label: string): unknown => ({ use: 'link', props: { to }, text: { label } });
const group = (heading: string | undefined, links: unknown[]): unknown => ({ use: 'sidebar-group', props: { rank: 3 }, ...(heading === undefined ? {} : { text: { heading } }), slots: { links } });
const page = {
  name: 'sidebar-test',
  level: 'page',
  kind: 'composition',
  route: '/sidebar-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'sidebar',
      props: { collapse: 'rail' },
      text: { label: 'Section', togglelabel: 'Menu' },
      slots: { groups: [group('Start', [link('/', 'Home'), link('/elsewhere', 'Here')]), group('More', [link('/atoms', 'Atoms')]), group(undefined, [link('/help', 'Help')])] },
    },
    { use: 'sidebar', props: { collapsed: true, toggletap: 'roomy' }, text: { label: 'Closed', togglelabel: 'Menu' }, slots: { groups: [group('Start', [link('/', 'Home')])] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name });
const tick = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const seen: Record<string, unknown> = {};
await tick(50);

const boxes = [...target.querySelectorAll<HTMLElement>(':scope > ir-stack')];
const [box, closed] = boxes;
const nav = box?.querySelector('nav') ?? null;
const region = nav?.closest('ir-region') as HTMLElement | null;
const toggle = box?.querySelector('ir-button[iconframe=padded] > button') as HTMLButtonElement | null;
const lists = [...(region?.querySelectorAll('ir-list') ?? [])];
const shape = (): Record<string, unknown> => ({ expanded: attr(toggle, 'aria-expanded'), hidden: region?.hidden ?? null, line: (box?.className ?? '').includes('ir:border-e-') && !(box?.className ?? '').includes('ir:[&:has(>[hidden])]:border-e-0') });

seen['shape'] = {
  navLabel: attr(nav, 'aria-label'),
  groups: lists.length,
  headings: [...(region?.querySelectorAll('h3') ?? [])].map(one => one.textContent?.trim()),
  listItems: lists.map(list => list.querySelectorAll(':scope > [role=listitem]').length),
  listNames: lists.map(list => {
    const id = attr(list, 'aria-labelledby');
    return id === null ? null : (document.getElementById(id)?.textContent?.trim() ?? 'missing');
  }),
  current: [...(region?.querySelectorAll('a') ?? [])].map(one => one.getAttribute('aria-current')),
  controls: attr(toggle, 'aria-controls') === region?.id && (region?.id ?? '') !== '',
  toggleLabel: attr(toggle, 'aria-label'),
  look: { box: attr(box, 'look'), region: attr(region, 'look') },
  print: attr(box, 'data-ir-print'),
  tap: { open: attr(box?.querySelector('ir-button[iconframe=padded]'), 'tap'), closed: attr(closed?.querySelector('ir-button[iconframe=padded]'), 'tap') },
  ...shape(),
};
seen['startsFolded'] = { hidden: (closed?.querySelector('nav')?.closest('ir-region') as HTMLElement | null)?.hidden, expanded: attr(closed?.querySelector('ir-button[iconframe=padded] > button'), 'aria-expanded') };

const before = [...target.querySelectorAll('*')];
toggle?.click();
await tick();
seen['folded'] = shape();
toggle?.click();
await tick();
seen['opened'] = shape();

// Escape inside the open navigation folds it, and focus goes back to the button.
if (narrow) {
  toggle?.click();
  await tick();
}
const first = region?.querySelector('a') as HTMLElement | null;
first?.focus();
first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
await tick();
seen['escape'] = { ...shape(), focusBack: document.activeElement === toggle };

// A redraw keeps every element the page drew.
drawn.update({});
await tick();
seen['redraw'] = before.every(one => one.isConnected);

// ---- a page drawn on a server: open, as on a wide screen, with its ARIA true before any script runs ----
{
  target.remove();
  const html = renderPageToHtml({ definition: definition as never, page: page.name });
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const served = holder.querySelector('ir-stack');
  seen['server'] = {
    expanded: attr(served?.querySelector('ir-button[iconframe=padded] button'), 'aria-expanded'),
    hidden: served?.querySelector('nav')?.closest('ir-region')?.hasAttribute('hidden'),
    named: [...holder.querySelectorAll('ir-list')].map(list => list.hasAttribute('aria-labelledby')),
  };
}

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
