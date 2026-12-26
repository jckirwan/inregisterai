/**
 * A layer made without `constraints` (record 0125): it says so as it is made, and what it says later names what is
 * really missing.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { Action, Constraint, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import type { WebContract } from '../src/definition.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ContractLayer } from '../src/contract/layer.ts';

const open: ContractLayer[] = [];
let warned: ReturnType<typeof spyOn<Console, 'warn'>>;
beforeEach(() => {
  warned = spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  for (const layer of open.splice(0)) layer.close();
  warned.mockRestore();
});
const lines = (): string[] => warned.mock.calls.map(call => String(call[0]));

const constraints = { filled: { purpose: 'x', rule: 'required' }, short: { purpose: 'x', rule: 'max-length', max: 3 } } as unknown as Record<string, Constraint>;
const slice = { purpose: 'x', shape: { type: 'object', properties: { n: { type: 'string' } } }, initial: { n: '' } } as unknown as StateSlice;
const save = { purpose: 'x', sets: { 'cart.n': '$args.n' }, must: { n: ['filled'] } } as unknown as Action;
const note = { purpose: 'x', sets: { 'note.n': '$args.n' }, must: { n: ['filled', 'short'] } } as unknown as Action;

const owner = (provides: string[], hasCode = false): Plan['owners'][string] => ({ provides, slices: provides.filter(name => !name.includes('.')), hasCode, wait: 500 });
const plan = (cartCode: boolean): Plan => ({
  owners: { cart: owner(['cart', 'cart.save'], cartCode), note: owner(['note', 'note.save']) },
  names: { cart: 'cart', 'cart.save': 'cart', note: 'note', 'note.save': 'note' },
  always: ['cart', 'note'],
  pages: {},
});
const contract = (actions: Record<string, Action> = { 'cart.save': save, 'note.save': note }): WebContract => ({ state: { cart: slice, note: slice }, actions, calls: {}, constraints }) as unknown as WebContract;

function layerOf(more: { given?: boolean; code?: boolean } = {}): ContractLayer {
  const { constraints: _kept, ...without } = contract();
  const layer = createContractLayer({
    ...(more.given === true ? contract() : without),
    plan: plan(more.code === true),
    keepAs: 'missing',
    ...(more.code === true ? { modules: { cart: async () => ({}) } } : {}),
  });
  open.push(layer);
  return layer;
}

describe('a layer not given the constraints its "must" names', () => {
  test('says so once as it is made, and names them', () => {
    layerOf();
    const said = lines().filter(line => line.includes('was not given'));
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('"filled", "short"');
    expect(said[0]).toContain('constraints: definition.contract.constraints');
  });

  test('says nothing when it was given them', () => {
    layerOf({ given: true });
    expect(lines()).toEqual([]);
  });

  test('an owner with code that did not change is not said to have changed', () => {
    const layer = layerOf({ code: true });
    layer.setContract(contract(), plan(true));
    layer.setContract(contract(), plan(true));
    expect(lines().filter(line => line.includes('changed and has code'))).toEqual([]);
    const said = lines().filter(line => line.includes('"cart"'));
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('constraint "filled"');
    expect(said[0]).toContain('was not given');
  });

  test('and does not hold back another owner that names the same constraint', async () => {
    const layer = layerOf({ code: true });
    layer.setContract(contract(), plan(true));
    expect(lines().filter(line => line.includes('"note"'))).toEqual([]);
    expect((await layer.run({ action: 'note.save', args: { n: '' } })).status).toBe('invalid');
    expect((await layer.run({ action: 'cart.save', args: { n: '' } })).status).toBe('invalid');
  });

  test('an owner with code that did change is said to need a build, once in the line', () => {
    const layer = layerOf({ code: true, given: true });
    layer.setContract(contract({ 'cart.save': { ...save, purpose: 'y' } as Action, 'note.save': note }), plan(true));
    const said = lines().find(line => line.includes('"cart"')) ?? '';
    expect(said).toContain('changed and has code, so it needs a build');
    expect(said.match(/until/gi)).toHaveLength(1);
    expect(said).not.toContain('so until a build');
  });
});

describe('what is said of an action a constraint refused', () => {
  test('nothing about a value being sent as it is', async () => {
    const layer = layerOf({ given: true });
    expect((await layer.run({ action: 'cart.save', args: { n: '' } })).status).toBe('invalid');
    const said = lines().find(line => line.includes('"cart.save" was not done')) ?? '';
    expect(said).toContain('the field "n" is not valid (filled)');
    expect(said).not.toContain('sent as it is');
  });
});
