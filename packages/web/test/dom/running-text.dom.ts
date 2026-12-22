/**
 * Rich text, lists and table heads matching running text (#352). Drawn by the live runtime in a fake DOM (happy-dom).
 * Run in its own process by `running-text.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { useDefinition } = await import('../../src/defaults.ts');
const { definition } = await import('../../src/definition.ts');
useDefinition(definition as never);

const make = (tag: string, attributes: Readonly<Record<string, string>>, value?: unknown): HTMLElement => {
  const block = document.createElement(tag) as HTMLElement & { value?: unknown };
  for (const [name, set] of Object.entries(attributes)) block.setAttribute(name, set);
  if (value !== undefined) block.value = value;
  return block;
};

const words = (link: string, opens?: string) => [{ parts: [{ text: 'See ' }, { text: 'the guide', link, ...(opens === undefined ? {} : { opens }) }] }, { item: 'bullets', parts: [{ text: 'One' }] }];

const rich = (attributes: Readonly<Record<string, string>>, value: unknown) => {
  const block = make('ir-rich-text', attributes, value);
  document.body.append(block);
  const link = block.querySelector('a');
  return {
    classes: block.className,
    links: block.querySelectorAll('a').length,
    target: link?.getAttribute('target') ?? null,
    rel: link?.getAttribute('rel') ?? null,
    said: link?.querySelector('[data-ir-newwindow]')?.textContent ?? null,
    arrow: link?.querySelector('[data-ir-newwindow-icon]')?.getAttribute('aria-hidden') ?? null,
    underline: link?.className ?? null,
    arrowBox: link?.querySelector('[data-ir-newwindow-icon]')?.parentElement?.className ?? null,
    arrowClasses: link?.querySelector('[data-ir-newwindow-icon]')?.getAttribute('class') ?? null,
    boldClasses: block.querySelector('strong')?.className ?? null,
    text: block.textContent,
  };
};

const listed = (attributes: Readonly<Record<string, string>>) => {
  const block = make('ir-list', attributes);
  block.append(document.createElement('div'), document.createElement('div'));
  document.body.append(block);
  return block.className;
};

const table = (attributes: Readonly<Record<string, string>>) => {
  const block = make('ir-table', { caption: 'Prices', ...attributes });
  const head = make('ir-rich-text', {}, [{ parts: [{ text: 'Price', bold: true }, { text: 'notes', link: '/notes' }] }]);
  head.dataset['irSlot'] = 'headers';
  const cell = make('ir-text', { text: 'One' });
  cell.dataset['irSlot'] = 'cells';
  block.append(head, cell);
  document.body.append(block);
  return { head: block.querySelector('th')?.className ?? '', bold: block.querySelectorAll('th strong').length, links: block.querySelectorAll('th a').length };
};

const told = { newwindowlabel: 'opens in a new window' };
console.log(
  JSON.stringify({
    plain: rich({}, words('https://example.com/')),
    leading: rich({ leading: 'loose' }, words('https://example.com/')),
    screens: rich({ leading: 'snug lg:loose' }, words('https://example.com/')),
    fresh: rich(told, words('https://example.com/', 'new')),
    untold: rich({}, words('https://example.com/', 'new')),
    here: rich(told, words('https://example.com/', 'here')),
    bold: rich({}, [{ parts: [{ text: 'Strong', bold: true }] }]),
    stepped: rich({ ...told, iconsize: 'small', icontone: 'muted' }, words('https://example.com/', 'new')),
    unsafe: rich(told, words('javascript:alert(1)', 'new')),
    list: listed({}),
    listLeading: listed({ leading: 'loose' }),
    listFine: listed({ itemgap: 'fine' }),
    listMarker: listed({ markertone: 'action' }),
    table: table({}),
    muted: table({ headlook: 'muted' }),
    errors,
  }),
);
