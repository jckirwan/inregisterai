import { expect, test } from 'bun:test';
import type { Action, Call, StateSlice } from '@inregister/definition';
import { createContractLayer } from '../src/contract/layer.ts';

/** A success with no body arrives as `{}` (0096). An action sets nothing from what a call promised and did not give. */
const call = (returns: unknown): Record<string, Call> => ({ 'cart.save': { purpose: 'Saves.', backend: { method: 'POST', path: '/cart' }, returns } as unknown as Call });
const layerWith = (returns: unknown, sets: Record<string, unknown>) =>
  createContractLayer({
    client: { call: async () => ({}) },
    state: { cart: { purpose: 'The cart.', shape: { type: 'object', properties: { total: { type: 'number' }, saved: { type: 'boolean' } } }, initial: { total: 1, saved: false } } as StateSlice },
    actions: { 'cart.save': { purpose: 'Saves.', call: 'cart.save', sets } as Action },
    calls: call(returns),
  });

test('a call that promises nothing is done', async () => {
  const layer = layerWith({ type: 'object' }, { 'cart.saved': true });
  expect(await layer.run({ action: 'cart.save', args: {} })).toMatchObject({ status: 'done', result: {} });
  expect(layer.state.get()).toMatchObject({ cart: { total: 1, saved: true } });
});

test('a call that promised a value fails, and shared state is left as it was', async () => {
  const layer = layerWith({ type: 'object', properties: { total: { type: 'number' } }, required: ['total'] }, { 'cart.total': { $bind: 'result.total' } });
  const outcome = await layer.run({ action: 'cart.save', args: {} });
  expect(outcome).toMatchObject({ status: 'failed' });
  expect(outcome.status === 'failed' ? outcome.error.message : '').toContain('is empty, which does not fit');
  expect(layer.state.get()).toMatchObject({ cart: { total: 1, saved: false } });
});
