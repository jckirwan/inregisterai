/**
 * Constraints through the door (0125): an owner's `constraints` and `must`, with their words, are registered and checked as
 * the files are, and `find` and `get` show the rules and the names a site gave them.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { loadDefinition } from '@inregister/definition';
import { webBundle } from '../../generate/src/web.ts';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let root = '';
let registry: Registry;

beforeEach(() => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-constraints-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const cart = {
  purpose: 'The cart.',
  constraints: { 'cart.need-email': { rule: 'required' }, 'cart.short-note': { rule: 'max-length', length: 140 } },
  actions: { 'cart.send': { purpose: 'Sends the cart.', call: 'team.invite', must: { email: ['cart.need-email'] } } },
};

async function client(): Promise<Client> {
  const [there, here] = InMemoryTransport.createLinkedPair();
  await mcpServer(registry, '0.0.0').connect(there);
  const made = new Client({ name: 'test', version: '0' });
  await made.connect(here);
  return made;
}

const said = async (at: Client, name: string, args: Record<string, unknown>): Promise<string> => ((await at.callTool({ name, arguments: args })).content as { text: string }[])[0]!.text;

describe('constraints through the door', () => {
  test('an owner keeps its constraints and musts, in its file and in the bundle', () => {
    const answer = registry.register({ owners: { cart } } as Change);
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
    const written = JSON.parse(readFileSync(join(root, 'state', 'cart.json'), 'utf8'));
    expect(written.constraints).toEqual(cart.constraints);
    expect(written.actions['cart.send'].must).toEqual({ email: ['cart.need-email'] });
    const bundle = webBundle(loadDefinition(root)) as unknown as { contract: { constraints: Record<string, unknown>; actions: Record<string, { must?: unknown }> } };
    expect(bundle.contract.constraints['cart.short-note']).toEqual({ rule: 'max-length', length: 140 });
    expect(bundle.contract.actions['cart.send']!.must).toEqual({ email: ['cart.need-email'] });
  });

  test('a must with no constraint behind it is refused, and nothing is written', () => {
    const answer = registry.register({ owners: { cart: { ...cart, constraints: {} } } } as Change);
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.code)).toContain('IR677');
    expect(answer.written).toEqual([]);
  });

  test('find and get show the rules, and the constraints a site named', async () => {
    registry.register({ owners: { cart } } as Change);
    const at = await client();
    const rules = await said(at, 'find', { query: 'constraint rules' });
    expect(rules).toContain('min-length');
    const named = await said(at, 'find', { query: 'email constraint' });
    expect(named).toContain('cart.need-email');
    const rule = await said(at, 'get', { names: ['matches'] });
    expect(rule).toContain('"field"');
    const one = await said(at, 'get', { names: ['cart.short-note'] });
    expect(one).toContain('max-length');
    expect(one).toContain('constraint.cart.short-note');
    expect(one).toContain('state/cart.json');
  });
});
