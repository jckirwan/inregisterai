import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';

/** A newer plan, from the registry, may name an owner whose slices and actions this build does not hold (#381). */

const slice = { purpose: 'x', shape: { type: 'object', properties: { count: { type: 'number' } } }, initial: { count: 0 } } as unknown as StateSlice;

const emptyPlan: Plan = { owners: {}, names: {}, always: [], pages: {} };

function planWithOwner(owner: string, provides: string[], extra: Partial<Plan> = {}): Plan {
  const slices = provides.filter(name => name === owner || name.endsWith('.draft'));
  return { owners: { [owner]: { provides, slices, hasCode: false, wait: 200 } }, names: Object.fromEntries(provides.map(name => [name, owner])), always: [], pages: {}, ...extra };
}

let warned: string[] = [];
const realWarn = console.warn;
beforeEach(() => {
  warned = [];
  console.warn = (...said: unknown[]) => void warned.push(said.join(' '));
});
afterEach(() => {
  console.warn = realWarn;
});

const aboutBuild = (): string[] => warned.filter(line => line.includes('needs a build'));

describe('an owner the site does not hold', () => {
  test('answers absent, never ready, and says once that a build is needed', async () => {
    const layer = createContractLayer({ state: {}, actions: {}, plan: emptyPlan });
    layer.setPlan(planWithOwner('cart', ['cart', 'cart.add']));
    expect(await layer.need('cart', 'event')).toEqual({ status: 'absent', closest: [] });
    expect(layer.ask('cart').status).toBe('absent');
    expect(layer.ask('cart.add').status).toBe('absent');
    expect(layer.ask('cart.count').status).toBe('absent');
    expect((await layer.run({ action: 'cart.add', args: {} })).status).toBe('unknown');
    layer.setPlan(planWithOwner('cart', ['cart', 'cart.add']));
    expect(layer.active()).toEqual([]);
    expect(layer.state.get()).toEqual({});
    expect(aboutBuild()).toHaveLength(1);
    expect(aboutBuild()[0]).toContain('"cart"');
    layer.close();
  });

  test('is not activated by the always tier or by a page', () => {
    const plan = planWithOwner('cart', ['cart', 'cart.add'], { always: ['cart'], pages: { shop: { activates: ['cart'], warms: [] } } });
    const layer = createContractLayer({ state: {}, actions: {}, plan: emptyPlan });
    const activated: string[] = [];
    layer.onReport(report => report.kind === 'activated' && activated.push(report.owner));
    layer.setPlan(plan);
    layer.enter('shop');
    expect(layer.active()).toEqual([]);
    expect(activated).toEqual([]);
    expect(layer.ask('cart').status).toBe('absent');
    layer.close();
  });

  test('is said for a plan the layer was made with too', async () => {
    const layer = createContractLayer({ state: {}, actions: {}, plan: planWithOwner('cart', ['cart']) });
    expect((await layer.need('cart', 'event')).status).toBe('absent');
    expect(aboutBuild()).toHaveLength(1);
    layer.close();
  });

  test('a name it gained is absent, and what the site holds of it still answers', async () => {
    const actions = { 'cart.add': { purpose: 'x', sets: { 'cart.count': 1 } } };
    const layer = createContractLayer({ state: { cart: slice }, actions: actions as never, plan: planWithOwner('cart', ['cart', 'cart.add']) });
    expect(aboutBuild()).toEqual([]);
    layer.setPlan(planWithOwner('cart', ['cart', 'cart.add', 'cart.draft', 'cart.clear']));
    expect((await layer.need('cart.draft', 'event')).status).toBe('absent');
    expect(layer.ask('cart.clear').status).toBe('absent');
    expect((await layer.run({ action: 'cart.add', args: {} })).status).toBe('done');
    expect(layer.ask('cart')).toEqual({ status: 'ready', value: { count: 1 } });
    expect(layer.ask('cart.count')).toEqual({ status: 'ready', value: 1 });
    expect(aboutBuild()).toHaveLength(1);
    expect(aboutBuild()[0]).toContain('"cart.draft"');
    layer.close();
  });
});
