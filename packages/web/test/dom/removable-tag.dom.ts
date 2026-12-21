/**
 * The removable tag (#268): a recipe of the tag atom with an icon button in its end slot, so the tag draws no control of its
 * own (0053, 0064). Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by `removable-tag.test.ts`.
 * Prints one JSON line.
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
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const page = {
  name: 'removable-test',
  level: 'page',
  kind: 'composition',
  route: '/removable-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [{ use: 'removable-tag', props: { fill: 'data-2' }, text: { label: 'Red', removelabel: 'Remove red' }, on: { remove: { action: 'drop' } } }],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const actions: string[] = [];
drawPage(target, { definition: definition as never, page: page.name, language: 'en', onAction: ({ action }) => void actions.push(action) });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
await tick();

const tag = target.querySelector('ir-tag');
const span = tag?.querySelector(':scope > span');
const button = span?.querySelector('ir-icon-button button') as HTMLButtonElement | null;
const drawn = {
  words: span?.firstElementChild?.textContent ?? null,
  inside: button !== null && button !== undefined,
  name: button?.getAttribute('aria-label') ?? null,
  fill: [...(span?.classList ?? [])].includes('ir-fill-data-2'),
  ownButtons: [...(tag?.querySelectorAll('button') ?? [])].filter(one => one.closest('ir-icon-button') === null).length,
};
button?.click();
await tick();
console.log(JSON.stringify({ drawn, actions, errors }));
