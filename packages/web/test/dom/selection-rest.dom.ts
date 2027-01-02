/**
 * The rest of the selection group composed (#174, 0053, 0055): pagination and segmented, each a composition of atoms with
 * looks and behaviours, drawn by the live runtime in a fake DOM (happy-dom), and again on a server. Each is held to what the
 * coded block did: its ARIA, its words, its symbols, its print mark, and a redraw that keeps every element. Run in its own
 * process by `selection-rest.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

/** Anything said on the console. */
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

const bind = (path: string): unknown => ({ $bind: path });
const link = (to: string, label: unknown): unknown => ({ use: 'link', props: { to }, text: { label } });
const radio = (value: string): unknown => ({ use: 'radio', props: { name: 'billing', value }, text: { label: value } });
const page = {
  name: 'selection-rest-test',
  level: 'page',
  kind: 'composition',
  route: '/selection-rest-test',
  purpose: 'Test page.',
  frame: 'plain',
  content: { key: 'selection-rest-test', handedIn: true, shape: { type: 'object', properties: { current: { type: 'number' }, back: {} } } },
  composition: [
    {
      use: 'pagination',
      props: { current: bind('content.current'), tap: 'roomy' },
      text: { label: 'Pages' },
      slots: { items: [link('/one', bind('content.back')), link('/elsewhere', '1'), link('/three', '2'), link('/four', 'Next')] },
    },
    { use: 'segmented', props: { tap: 'compact' }, text: { label: 'Billing' }, slots: { items: [radio('month'), radio('year'), { use: 'text', text: { text: 'Stray' } }] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, content: { current: 2, back: 'Previous' } });
const tick = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
const $ = <E extends Element = HTMLElement>(selector: string, inside: ParentNode | null = target): E => (inside ?? target).querySelector(selector) as E;
const $$ = (selector: string, inside: ParentNode | null = target): HTMLElement[] => [...(inside ?? target).querySelectorAll<HTMLElement>(selector)];
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const seen: Record<string, unknown> = {};
await tick(150);

const nav = (): HTMLElement => $('nav[aria-label="Pages"]');
const anchors = (): HTMLElement[] => $$('a', nav());
const chevrons = (): (string | null)[] => anchors().map(one => one.querySelector(':scope > [data-ir-chevron][aria-hidden=true]')?.getAttribute('data-ir-chevron') ?? null);

// ---- pagination ----
seen['pagination'] = {
  list: attr($('ir-list', nav()), 'role'),
  items: $$('ir-link', nav()).map(one => attr(one, 'role')),
  links: anchors().map(one => one.textContent),
  buttons: $$('button', nav()).length,
  current: anchors().map(one => one.getAttribute('aria-current')),
  chevrons: chevrons(),
  print: attr(nav()?.closest('ir-region'), 'data-ir-print'),
  tap: [...($('ir-list', nav())?.classList ?? [])].filter(name => name.startsWith('ir-tap-')),
};

// The page moves on: the place changes, and previous becomes a number. The symbol goes with it, and every element stays.
{
  // The symbol on previous goes on purpose, so it is left out of what must stay.
  const kept = $$('*').filter(one => one.closest('[data-ir-chevron]') === null);
  drawPage(target, { definition: definition as never, page: page.name, content: { current: 3, back: '0' } });
  await tick(150);
  seen['paginationChanged'] = { current: anchors().map(one => one.getAttribute('aria-current')), chevrons: chevrons(), same: kept.every(one => one.isConnected) };
}

// ---- segmented ----
{
  const group = $('ir-row[look="segments"]');
  const stray = $('ir-text', group);
  seen['segmented'] = {
    role: attr(group, 'role'),
    label: attr(group, 'aria-label'),
    radios: $$('input[type=radio]', group).map(one => (one as HTMLInputElement).value),
    look: (group?.className ?? '').includes('ir:ir-segments'),
    strayHidden: (group?.className ?? '').includes('ir:[&>:not(ir-radio,ir-toggle-button,ir-button,[data-ir-reason])]:hidden!') && stray !== null,
    tap: [...(group?.classList ?? [])].filter(name => name.startsWith('ir-tap-')),
    print: attr(group, 'data-ir-print'),
  };
}

// ---- on a server ----
{
  target.remove();
  const html = renderPageToHtml({ definition: definition as never, page: page.name, content: { current: 2, back: 'Previous' } });
  const box = document.createElement('div');
  box.innerHTML = html;
  seen['server'] = {
    current: [...box.querySelectorAll('nav[aria-label="Pages"] a')].map(one => one.getAttribute('aria-current')),
    group: [attr(box.querySelector('ir-row[look="segments"]'), 'role'), attr(box.querySelector('ir-row[look="segments"]'), 'aria-label')],
  };
}

void drawn;
console.log(JSON.stringify({ ...seen, errors }));
