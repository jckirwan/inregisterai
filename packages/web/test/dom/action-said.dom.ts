/**
 * An action never stops in silence (#375): what each way of not being done says, and that an empty string an action's args
 * give is sent. In a fake DOM (happy-dom). Run by `action-said.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
const said: string[] = [];
console.warn = (...words: unknown[]) => void said.push(words.map(String).join(' '));

const { createContractLayer } = await import('../../src/contract/layer.ts');

const sent: unknown[] = [];
const layer = createContractLayer({
  client: {
    call: (name: string, input: unknown) => {
      sent.push([name, input]);
      return name === 'broken' ? Promise.reject(new Error('The connector threw.')) : Promise.resolve({});
    },
  } as never,
  state: {},
  actions: { save: { purpose: 'x', call: 'save' }, broken: { purpose: 'x', call: 'broken' } } as never,
  calls: { save: { takes: { type: 'object', properties: { email: { type: 'string' } }, required: ['email'] } }, broken: {} } as never,
});

const one = async (action: string, args: Record<string, unknown>) => {
  said.length = 0;
  sent.length = 0;
  // A form of its own each time: a press marks the fields its call needs as required, and they stay so.
  document.body.innerHTML = '<form><input name="email"><button></button></form>';
  const origin = document.querySelector('button') as unknown as Element;
  const outcome = await layer.run({ action, args, origin });
  return { status: outcome.status, field: (outcome as { field?: string }).field ?? null, sent: [...sent], said: said.filter(words => !words.includes('given no plan')) };
};

const seen = {
  given: await one('save', { email: '' }),
  none: await one('save', { email: null }),
  empty: await one('save', {}),
  broken: await one('broken', {}),
  unknown: await one('nothing', {}),
};
console.log(JSON.stringify(seen));
