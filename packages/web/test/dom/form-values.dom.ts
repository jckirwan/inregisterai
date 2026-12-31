/**
 * What a form hands on as `values` (0211): no secret, no hidden value and nothing joined from outside. Run in its own process
 * by `form-values.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLInputElement', 'HTMLFormElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();

const form = document.createElement('ir-form');
form.innerHTML = `
  <input name="plain" value="1">
  <input name="shown" type="text" value="2" data-ir-secret="">
  <input name="hidden" type="hidden" value="3">
  <input name="card" autocomplete="Section-Pay CC-Number" value="4">
  <input name="code" autocomplete="ONE-TIME-CODE" value="5">
  <input name="new" autocomplete="New-Password" value="6">
  <input name="other" form="elsewhere" value="7">`;
document.body.append(form);
let values: unknown;
form.addEventListener('submit', event => void (values = (event as unknown as CustomEvent<{ values: unknown }>).detail?.values ?? values));
form.querySelector('form')?.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }) as never);
await new Promise(done => setTimeout(done, 15));
console.log(JSON.stringify({ values }));
