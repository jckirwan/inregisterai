/**
 * Runs the React scenario in a fake DOM (happy-dom), in its own process, for `packages/web/test/react.test.ts`.
 * It prints one JSON line: the report. The real browser runs the same scenario from `tools/frameworks/run.ts`.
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
] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import(join(ROOT, 'packages', 'web', 'src', 'blocks', 'register.ts'));
defineRegistered();

const { run } = await import(join(ROOT, 'apps', 'react-demo', 'test', 'scenario.ts'));
const report = await run();
console.log(JSON.stringify(report));
await window.happyDOM.close();
