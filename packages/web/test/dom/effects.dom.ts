/**
 * Effects and timing (0134), drawn by the live runtime in a fake DOM (happy-dom): a step that waits, copy and share, and where
 * focus goes as one page takes the place of another. Run in its own process by `effects.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const pageOf = (name: string, composition: readonly unknown[]) => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', frame: 'plain', composition });
const press = (label: string, use: string, reads: Record<string, unknown>) => ({
  use: 'button',
  text: { label },
  behaviours: [{ use, with: reads }],
  on: Object.fromEntries((use === 'copy-text' ? ['copied', 'failed'] : ['shared', 'copied', 'failed']).map(event => [event, { action: `said.${event}` }])),
});

const pages = [
  pageOf('typing-page', [
    {
      use: 'text-field',
      props: { name: 'words' },
      text: { label: 'Search' },
      behaviours: [{ use: 'live-value' }],
      on: { value: [{ action: 'search.ask', args: { words: bind('event.value') }, debounce: 100 }, { action: 'search.typed', args: { words: bind('event.value') } }, { action: 'search.started', once: true }] },
    },
  ]),
  pageOf('press-page', [press('Copy', 'copy-text', { text: 'AB-12' }), press('Copy nothing', 'copy-text', { text: '' }), press('Share', 'share-link', { to: '/plans', title: 'Plans' }), press('Share here', 'share-link', {}), press('Share a trick', 'share-link', { to: 'javascript:alert(1)' })]),
  pageOf('first-page', [{ use: 'heading', props: { rank: 1 }, text: { text: 'First' } }, { use: 'link', props: { to: '/second-page' }, text: { label: 'On' } }]),
  pageOf('second-page', [{ use: 'heading', props: { rank: 2 }, text: { text: 'Not this' } }, { use: 'heading', props: { rank: 1 }, text: { text: 'Second' } }]),
  pageOf('bare-page', [{ use: 'text', text: { text: 'No title' } }]),
];
const definition = { ...bundle, entries: { ...bundle.entries, ...Object.fromEntries(pages.map(page => [page.name, page])) } } as never;

const asked: string[] = [];
const target = document.createElement('div');
document.body.append(target);
const show = (page: string, at: HTMLElement = target) =>
  drawPage(at, { definition, page, onAction: ({ action, args }) => void asked.push(`${action}${Object.keys(args).length > 0 ? ` ${Object.values(args).join(' ')}` : ''}`) });
const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
const seen: Record<string, unknown> = {};

// A step that waits, beside one that does not, and one that acts once.
show('typing-page');
await wait();
const type = (words: string): void => {
  const input = target.querySelector('input') as HTMLInputElement;
  input.value = words;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
type('b');
type('bo');
type('boo');
const soon = [...asked];
await wait(200);
seen['typing'] = { soon, then: asked.slice(soon.length) };

// What waits on a page that has gone is not done.
asked.length = 0;
type('book');
show('first-page');
await wait(200);
seen['left'] = asked.filter(one => one.startsWith('search.ask'));

// Copy and share.
const device = globalThis.navigator;
const give = (name: 'clipboard' | 'share' | 'canShare', value: unknown): void => void Object.defineProperty(device, name, { configurable: true, value });
const copied: string[] = [];
const shared: unknown[] = [];
const pressed = async (label: string): Promise<string[]> => {
  asked.length = 0;
  ([...target.querySelectorAll('ir-button button')].find(one => one.textContent?.trim() === label) as HTMLButtonElement).click();
  await wait(10);
  return [...asked];
};
show('press-page');
await wait();
give('clipboard', { writeText: async (words: string) => void copied.push(words) });
give('share', undefined);
give('canShare', undefined);
seen['copy'] = { said: await pressed('Copy'), copied: copied.splice(0) };
seen['copyNothing'] = { said: await pressed('Copy nothing'), copied: copied.splice(0) };
seen['shareByCopy'] = { said: await pressed('Share'), copied: copied.splice(0) };
seen['trick'] = { said: await pressed('Share a trick'), copied: copied.splice(0) };
give('clipboard', { writeText: async () => Promise.reject(new Error('not allowed')) });
seen['refused'] = await pressed('Copy');
give('share', async (what: unknown) => void shared.push(what));
seen['share'] = { said: await pressed('Share'), here: await pressed('Share here'), shared: shared.splice(0) };
give('share', async () => Promise.reject(Object.assign(new Error('closed'), { name: 'AbortError' })));
seen['closed'] = await pressed('Share');
give('share', async () => Promise.reject(new Error('broken')));
seen['broken'] = await pressed('Share');

// Focus as one page takes the place of another.
const at = (): string => {
  const now = document.activeElement;
  return now === null || now === document.body ? 'nowhere' : `${now.localName} ${now.textContent?.trim() ?? ''}`.trim();
};
const fresh = document.createElement('div');
document.body.append(fresh);
(document.activeElement as HTMLElement | null)?.blur();
show('first-page', fresh);
await wait(10);
const first = at();
fresh.querySelector('a')?.focus();
const onLink = at();
show('first-page', fresh);
await wait(10);
const again = at();
show('second-page', fresh);
await wait(10);
const second = { at: at(), tabindex: document.activeElement?.getAttribute('tabindex') };
const title = document.activeElement as HTMLElement;
title.blur();
seen['focus'] = { first, onLink, again, second, tabindexAfter: title.hasAttribute('tabindex') };

const outside = document.createElement('input');
const link = document.createElement('a');
link.href = '/bare-page';
link.textContent = 'Bare';
document.body.append(outside, link);
outside.focus();
show('first-page', fresh);
await wait(10);
const typing = at();
link.focus();
show('bare-page', fresh);
await wait(10);
seen['focusOutside'] = { typing, noTitle: document.activeElement === fresh };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
