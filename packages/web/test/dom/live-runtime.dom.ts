/**
 * One live, keyed runtime (0053, answers 5 and 8): the steps in `../live-scenario.ts`, run in a fake DOM
 * (happy-dom), in its own process, by `live-runtime.test.ts`. It prints one JSON line with what it saw. `bun run frameworks`
 * runs the same steps in a real browser (issue 184).
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'Element',
  'Node',
  'Text',
  'Comment',
  'CustomEvent',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'MutationObserver',
  'customElements',
  'getComputedStyle',
  'matchMedia',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'ResizeObserver',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'HTMLDetailsElement',
  'HTMLIFrameElement',
  'HTMLDialogElement',
  'SVGElement',
  'DocumentFragment',
] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { generate } = await import('../../../generate/src/index.ts');
const { run } = await import('../live-scenario.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

console.log(JSON.stringify(await run(bundle)));
await window.happyDOM.close();
