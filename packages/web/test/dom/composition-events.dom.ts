/**
 * `search` is raised by the composition itself; `change` is the field's own, reaching the page by bubbling (0053).
 * A composition may name an event as the browser names one of its own, such as `search` or `change`. The page that placed it
 * hears only what a block or behaviour inside raised. Run by `composition-events.test.ts`. Prints one JSON line.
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
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const plain = { shape: 'plain', required: true, purpose: 'Words.' };
const words = { type: 'object', properties: { value: { type: 'string' } } };
const finder = {
  name: 'finder',
  level: 'block',
  kind: 'composition',
  purpose: 'A search field that says what was asked for.',
  text: { label: plain },
  events: { search: words, change: words },
  composition: [{ use: 'text-field', props: { name: 'q', kind: 'search' }, text: { label: { $bind: 'text.label' } }, on: { change: [{ raise: 'search', args: { value: { $bind: 'event.value' } } }] } }],
};
const action = (heard: string): unknown => ({ action: heard, args: { value: { $bind: 'event.value' } } });
/** Raises `change` from the field's own `change`: the field's bubbles up beside it, and only the composition's is heard. */
const renamer = { ...finder, name: 'renamer', events: { change: words }, composition: [{ use: 'text-field', props: { name: 'r' }, text: { label: { $bind: 'text.label' } }, on: { change: [{ raise: 'change', args: { value: 'raised' } }] } }] };
const page = { name: 'find-page', level: 'page', kind: 'composition', route: '/find', purpose: 'x', composition: [{ use: 'finder', text: { label: 'Search' }, on: { search: action('searched'), change: action('changed') } }, { use: 'renamer', text: { label: 'Name' }, on: { change: action('renamed') } }] };
const definition = { ...bundle, entries: { ...bundle.entries, finder, renamer, 'find-page': page } } as never;

const heard: { action: string; args: unknown }[] = [];
const host = document.createElement('div');
document.body.append(host);
drawPage(host, { definition, page: 'find-page', onAction: request => void heard.push({ action: request.action, args: request.args }) });
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 20));
await settle();

const input = host.querySelector('input') as HTMLInputElement;
// What a browser does: it fires its own `search` (no detail), and `input` and `change` from the field, all bubbling.
input.value = 'sea';
input.dispatchEvent(new Event('search', { bubbles: true }));
await settle();
const browsers = heard.splice(0);
input.dispatchEvent(new Event('change', { bubbles: true }));
await settle();

const typed = heard.splice(0);
const other = host.querySelector('input[name=r]') as HTMLInputElement;
other.value = 'ben';
other.dispatchEvent(new Event('change', { bubbles: true }));
await settle();

console.log(JSON.stringify({ browsers, typed, renamed: heard, errors }));
process.exit(0);
