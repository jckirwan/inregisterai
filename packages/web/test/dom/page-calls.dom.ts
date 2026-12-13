/**
 * A page with a slow call and a failing call, and a list that opens a dialog (#137, #147), in a fake DOM (happy-dom).
 * Run in its own process by `page-calls.test.ts`. The same scenario runs in a real browser in `bun run frameworks`.
 * It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();
const { run } = await import(join(ROOT, 'tools', 'frameworks', 'page-scenario.ts'));

console.log(JSON.stringify(await run(definition)));
await window.happyDOM.close();
