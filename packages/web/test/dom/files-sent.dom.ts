/** Files chosen in a form, handed to the call that takes them (0158). In a fake DOM. Run by `files-sent.test.ts`. Prints one JSON line. */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;

const { createContractLayer } = await import('../../src/contract/layer.ts');

let sent: Record<string, unknown>[] = [];
const layer = createContractLayer({
  client: { call: (_name: string, input: Record<string, unknown>) => (sent.push(input), Promise.resolve({})) } as never,
  state: { form: { purpose: 'x', shape: { type: 'object', properties: { done: { type: 'boolean' } } }, initial: { done: false } } } as never,
  constraints: { 'cv.pdf': { rule: 'file-type', types: ['application/pdf'] } },
  actions: { 'cv.send': { purpose: 'x', call: 'cv.send', sets: { 'form.done': true }, must: { cv: ['cv.pdf'] } } } as never,
  calls: { 'cv.send': { purpose: 'x', backend: { method: 'POST', path: '/c' }, takes: { type: 'object', properties: { note: { type: 'string' }, cv: { type: 'file' }, more: { type: 'array', items: { type: 'file' } } }, required: ['cv'] }, returns: { type: 'object' } } } as never,
});

document.body.innerHTML = '<form><input type="file" name="cv"><input type="file" name="more" multiple><input type="file" name="stray"><input name="note" value="hi"><button></button></form>';
const origin = document.querySelector('button') as unknown as Element;
// Set as the fake DOM's own files, so the field's `value` and its "required" follow them, as in a browser.
const choose = (name: string, files: readonly File[]): void => void Reflect.set(document.querySelector(`[name="${name}"]`) as unknown as object, 'files', files);
const run = async (args: Record<string, unknown> = {}): Promise<unknown> => {
  sent = [];
  const outcome = await layer.run({ action: 'cv.send', args, origin, messageFor: name => `said ${name}` });
  const shown = Object.fromEntries(Object.entries(sent[0] ?? {}).map(([name, value]) => [name, value instanceof File ? value.name : Array.isArray(value) ? value.map(one => (one instanceof File ? one.name : one)) : value]));
  return { status: outcome.status, sent: shown };
};
const pdf = new File(['x'], 'cv.pdf', { type: 'application/pdf' });
const word = new File(['x'], 'cv.doc', { type: 'application/msword' });

choose('cv', [pdf]);
choose('more', []);
choose('stray', [word]);
const one = await run();
choose('more', [pdf, word]);
const several = await run();
choose('cv', [word]);
const wrong = await run();
// A file the site's own code gives, such as one dropped on the page, is judged as a chosen one is.
const given = await run({ cv: pdf });
const givenWrong = await run({ cv: word });

console.log(JSON.stringify({ one, several, wrong, given, givenWrong, state: layer.state.get() }));
layer.close();
process.exit(0);
