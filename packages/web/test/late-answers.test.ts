/** What was stored earlier, or comes late, is asked whose it was (0075, 0092). */
import { expect, test } from 'bun:test';
import { readKept } from '../src/contract/keep.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import { stateAt } from '../src/contract/store.ts';

const cart = { purpose: '.', keep: 'browser', shape: { type: 'object', properties: { items: { type: 'integer' } }, required: ['items'], additionalProperties: false }, initial: { items: 0 } } as never;

test('a visitor slice found in what was stored for the slice around it is not read back', () => {
  const before = globalThis.localStorage;
  Reflect.set(globalThis, 'localStorage', { getItem: () => '{"items":2,"draft":{"note":"private"}}' });
  try {
    const read = readKept({ cart }, { cart: { items: 0 } }, 'late', () => ['draft']);
    expect(stateAt(read, 'cart.items')).toBe(2);
    expect(stateAt(read, 'cart.draft')).toBeUndefined();
  } finally {
    Reflect.set(globalThis, 'localStorage', before);
  }
});

test('a page load still under way when the visitor leaves does not give their answer', async () => {
  const shape = { type: 'string' };
  const layer = createContractLayer({
    client: { call: async () => 'private', session: async () => ({ signedIn: true, subject: 'ana' }), signOut: async () => undefined } as never,
    state: {},
    actions: {},
    calls: { 'me.get': { purpose: '.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: shape } } as never,
    apis: { account: { purpose: '.', base: { $setting: 'a' }, session: { source: 'visitor-session' } } } as never,
    keepAs: 'late-load',
  });
  await layer.visitor.check();
  const page = { name: 'mine', data: { me: { call: 'me.get' } } } as never;
  expect(await layer.load(page)).toEqual({ me: 'private' });
  const late = layer.load(page);
  const out = layer.visitor.signOut();
  await expect(late).rejects.toThrow('The visitor changed');
  await out;
  layer.close();
});

test('an answer that came in time is not given once its visitor left while another was still on its way', async () => {
  const shape = { type: 'string' };
  let publicAnswer = (_: string): void => undefined;
  const layer = createContractLayer({
    client: {
      call: async (name: string) => (name === 'me.get' ? 'private' : new Promise<string>(resolve => (publicAnswer = resolve))),
      session: async () => ({ signedIn: true, subject: 'ana' }),
      signOut: async () => undefined,
    } as never,
    state: {},
    actions: {},
    calls: { 'me.get': { purpose: '.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: shape }, 'news.list': { purpose: '.', backend: { method: 'GET', path: '/news' }, returns: shape } } as never,
    apis: { account: { purpose: '.', base: { $setting: 'a' }, session: { source: 'visitor-session' } } } as never,
    keepAs: 'late-pair',
  });
  await layer.visitor.check();
  const late = layer.load({ name: 'mine', data: { me: { call: 'me.get' }, news: { call: 'news.list' } } } as never);
  const settled = late.then(
    () => 'given',
    (problem: Error) => problem.message,
  );
  await Bun.sleep(5);
  await layer.visitor.signOut();
  publicAnswer('news');
  expect(await settled).toContain('The visitor changed');
  layer.close();
});
