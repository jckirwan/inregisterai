/**
 * The timeline and the short pager recipes, drawn by the live runtime in a fake DOM (happy-dom), which lays nothing out. Run in
 * its own process by `tables-text-recipes.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition } = await import('../../src/definition.ts');

/** The range as each language writes it, its blanks filled as a page fills them. */
const words = { en: '{from}-{to} of {total}', es: '{from}-{to} de {total}', fr: '{from}-{to} sur {total}' } as const;
const wait = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));
const draw = async (composition: readonly object[], language: keyof typeof words = 'en'): Promise<HTMLElement> => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const page = { name: 'recipes-page', level: 'page', kind: 'composition', route: '/recipes-page', purpose: 'Test page.', frame: 'plain', composition: [{ use: 'holder-block' }] };
  // It holds the page number, as a page's own state would.
  const holder = { name: 'holder-block', level: 'block', kind: 'composition', purpose: 'Holds the page.', local: { page: { shape: 'integer', start: 1 } }, composition };
  const held = Object.fromEntries(Object.entries(definition.words).map(([name, all]) => [name, { ...all, 'orders.range': words[name as keyof typeof words] }]));
  drawPage(host, { definition: { ...definition, words: held, entries: { ...definition.entries, 'recipes-page': page, 'holder-block': holder } } as never, page: 'recipes-page', language });
  await wait();
  return host;
};

const line = await draw([
  {
    use: 'timeline',
    props: {
      entries: [
        { key: 'a', tone: 'success', toneword: 'Done', title: 'Paid', date: '2026-12-07', note: 'By card.' },
        { key: 'b', tone: 'danger', toneword: 'Failed', title: 'Refused' },
        { key: 'c', tone: 'info', toneword: 'Note', title: 'Sent' },
      ],
    },
  },
]);
const list = line.querySelector('ir-list') as HTMLElement;
const timeline = {
  role: list.getAttribute('role'),
  items: [...list.children].map(item => item.getAttribute('role')),
  lines: [...list.children].map(item => item.querySelectorAll('ir-divider hr[aria-hidden=true]').length),
  said: [...list.children].map(item => item.querySelector('ir-icon [role=img]')?.getAttribute('aria-label')),
  symbols: [...list.children].map(item => item.querySelectorAll('ir-icon [data-ir-icon]').length),
  words: [...list.children].map(item => [...item.querySelectorAll('p, time')].map(one => one.textContent?.trim() ?? '').filter(one => one !== '').length),
};

const TOTAL = 12;
const end = (which: string) => ({ $bind: 'local.page', via: 'page-range', args: { size: 5, total: TOTAL, end: which } });
const pager = {
  use: 'pagination-range',
  props: { page: { $bind: 'local.page' }, size: 5, total: TOTAL },
  text: { label: 'Pages of orders', range: { $word: 'orders.range', values: { from: end('first'), to: end('last'), total: TOTAL } }, previous: 'Previous', next: 'Next' },
  on: { change: { set: { 'local.page': { $bind: 'event.page' } } } },
};
const read = (host: HTMLElement) => ({
  range: host.querySelector('p')?.textContent,
  buttons: [...host.querySelectorAll('button')].map(one => one.textContent?.trim()),
  off: [...host.querySelectorAll('ir-list > ir-icon')].map(one => one.querySelector('[aria-label]')?.getAttribute('aria-label') ?? one.getAttribute('aria-label')),
});
const host = await draw([pager]);
const press = async (name: string): Promise<void> => {
  ([...host.querySelectorAll('button')].find(one => one.textContent?.trim() === name) as HTMLElement).click();
  await wait();
};
const pages = [read(host)];
await press('Next');
pages.push(read(host));
await press('Next');
pages.push(read(host));
await press('Previous');
pages.push(read(host));
const named = host.querySelector('nav')?.getAttribute('aria-label');
const spoken = { es: read(await draw([pager], 'es')).range, fr: read(await draw([pager], 'fr')).range };

process.stdout.write(`${JSON.stringify({ timeline, pages, named, spoken, errors })}\n`);
process.exit(0);
