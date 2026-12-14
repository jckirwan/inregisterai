/**
 * A page is drawn once, and HTML a server drew is adopted, not drawn again (issue 184): the steps in `../draw-scenario.ts`,
 * run in a fake DOM (happy-dom), in its own process, by `adopt.test.ts`. It prints one JSON line with what it saw.
 * `bun run frameworks` runs the same steps in a real browser.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'HTMLTemplateElement', 'SVGElement', 'DocumentFragment', 'ShadowRoot'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { generate } = await import('../../../generate/src/index.ts');
const { run } = await import('../draw-scenario.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

console.log(JSON.stringify(await run(bundle)));
await window.happyDOM.close();
