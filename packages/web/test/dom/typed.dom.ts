/**
 * What a page keeps of what was typed, while a visitor signs in again (0060), in a fake DOM (happy-dom), in its own
 * process, run by `typed.test.ts`. It prints one JSON line with what was kept.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const { keepTyped } = await import('../../src/render/render-page.ts');

const form = document.createElement('div');
form.innerHTML = [
  '<input name="email" type="email">',
  '<input name="password" type="password">',
  '<input name="secret" type="hidden">',
  '<input name="code" autocomplete="one-time-code">',
  '<input name="current" autocomplete="current-password">',
  '<input name="next" autocomplete="section-a new-password">',
  '<textarea name="note"></textarea>',
].join('');
document.body.append(form);
for (const input of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[name]')) input.value = `typed-${input.name}`;

const typed = keepTyped(form as unknown as HTMLElement);
console.log(JSON.stringify({ kept: [...typed.values.keys()].sort() }));
