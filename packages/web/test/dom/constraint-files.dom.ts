/**
 * `file-type` and `file-size` (0125, step 5): judged on the files chosen in a field, by the type the browser gives and the
 * size. In a fake DOM (happy-dom). Run by `constraints.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;

const { createContractLayer } = await import('../../src/contract/layer.ts');

let sent: unknown[] = [];
const layer = createContractLayer({
  client: { call: (_name: string, input: unknown) => (sent.push(input), Promise.resolve({})) } as never,
  state: {} as never,
  constraints: { 'cv.need': { rule: 'required' }, 'cv.pdf': { rule: 'file-type', types: ['application/pdf', 'image/*'] }, 'cv.small': { rule: 'file-size', bytes: 100 }, 'cv.two': { rule: 'max-length', length: 2 } },
  actions: { 'cv.send': { purpose: 'x', call: 'cv.send', must: { cv: ['cv.need', 'cv.two', 'cv.pdf', 'cv.small'] } } } as never,
  calls: { 'cv.send': { purpose: 'x', backend: { method: 'POST', path: '/c' }, takes: { type: 'object', properties: { note: { type: 'string' } } }, returns: { type: 'object' } } } as never,
});

document.body.innerHTML = '<form><input type="file" name="cv" multiple><input name="note" value="hi"><button></button></form>';
const input = document.querySelector('input[type="file"]') as HTMLInputElement;
const origin = document.querySelector('button') as unknown as Element;
const choose = async (files: readonly { type: string; size: number }[]) => {
  Object.defineProperty(input, 'files', { configurable: true, get: () => files });
  input.dispatchEvent(new window.Event('change', { bubbles: true }) as unknown as Event);
  const outcome = await layer.run({ action: 'cv.send', args: {}, origin, messageFor: name => `said ${name}` });
  return { status: outcome.status, reason: (outcome as { reason?: string }).reason ?? null, shown: input.validationMessage };
};
const pdf = { type: 'application/pdf', size: 100 };

const none = await choose([]);
const many = await choose([pdf, pdf, pdf]);
const word = await choose([pdf, { type: 'application/msword', size: 1 }]);
// A browser that does not know a file's kind gives no type, and such a file is not one of those asked for.
const unknown = await choose([{ type: '', size: 1 }]);
const big = await choose([{ type: 'image/png', size: 101 }]);
const fine = await choose([pdf, { type: 'image/png', size: 1 }]);

console.log(JSON.stringify({ none, many, word, unknown, big, fine, sent }));
layer.close();
process.exit(0);
