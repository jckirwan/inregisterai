/**
 * A refused field's message in its `field-error` (0125, step 6): in the brand's look, tied to the field, said once. In a
 * fake DOM (happy-dom). Run by `constraints.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'customElements', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;

const { defineBlocks } = await import('../../src/index.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
defineBlocks();

let bubbles = 0;
window.HTMLInputElement.prototype.reportValidity = function () {
  bubbles += 1;
  return false;
};
const layer = createContractLayer({
  client: { call: () => Promise.resolve({}) } as never,
  state: {} as never,
  constraints: { 'a.need': { rule: 'required' } },
  actions: { 'a.send': { purpose: 'x', call: 'a.send', must: { email: ['a.need'], name: ['a.need'] } } } as never,
  calls: { 'a.send': { purpose: 'x', backend: { method: 'POST', path: '/a' }, takes: { type: 'object', properties: { email: { type: 'string' }, name: { type: 'string' } } }, returns: { type: 'object' } } } as never,
});

const draw = (more: string): void => {
  document.body.innerHTML = `<form><ir-text-field field="email" name="email" label="Email"></ir-text-field>${more}<ir-text-field field="name" name="name" label="Name" value="Ada"></ir-text-field><button></button></form>`;
};
const input = (): HTMLInputElement => document.querySelector('input[name="email"]') as HTMLInputElement;
const note = (): Element | null => document.querySelector('ir-field-error p');
const seen = () => ({
  words: note()?.textContent ?? null,
  role: note()?.getAttribute('role') ?? null,
  describedBy: input().getAttribute('aria-describedby'),
  invalid: input().getAttribute('aria-invalid'),
  focused: document.activeElement === (input() as unknown),
});
const send = async () => {
  bubbles = 0;
  await layer.run({ action: 'a.send', args: {}, origin: document.querySelector('button') as unknown as Element, messageFor: () => 'Fill in this field.' });
  return { ...seen(), bubbles };
};
const type = (): void => void input().dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);

// The press was on the button: focus moves to the field, which reads its message, so the message does not also announce.
draw('<ir-field-error for="email"></ir-field-error>');
const pressed = await send();
type();
const typed = seen();

// Enter in the field itself: focus does not move, so the message must announce.
draw('<ir-field-error for="email"></ir-field-error>');
input().focus();
const entered = await send();

// What the page had there comes back.
draw('<ir-field-error for="email" text="That address is taken."></ir-field-error>');
const replaced = await send();
type();
const restored = seen();

// With no field-error the browser shows the words, as before.
draw('');
const bare = await send();

console.log(JSON.stringify({ pressed, typed, entered, replaced, restored, bare }));
layer.close();
process.exit(0);
