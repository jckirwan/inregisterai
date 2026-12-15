import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mayMaintain } from '../src/live.ts';
import { Registry } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

function copySample(): string {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-owners-'));
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  return join(tmp, 'definition');
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

let root = '';
let registry: Registry;
beforeEach(() => {
  root = copySample();
  registry = new Registry(root);
});

const cart = {
  purpose: 'What is in the cart.',
  slices: { cart: { purpose: 'The items.', shape: { count: 'number' }, initial: { count: 0 } } },
  actions: { 'cart.empty': { purpose: 'Empties the cart.', sets: { 'cart.count': 0 } } },
};

describe('the door and owners', () => {
  test('an owner is written to its own file, in the shorthand, and joins the plan', () => {
    const answer = registry.register({ owners: { cart } });
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain(join('state', 'cart.json'));
    const text = readFileSync(join(root, 'state', 'cart.json'), 'utf8');
    expect(JSON.parse(text).slices.cart.shape).toEqual({ count: 'number' });
    expect(registry.definition.owners['cart']?.file).toBe('state/cart.json');
    expect(registry.definition.contract.state['cart']).toBeDefined();
  });

  test('two owners for one name are refused, and nothing is written', () => {
    const answer = registry.register({ owners: { cart: { ...cart, slices: { ...cart.slices, session: { purpose: 'Again.', shape: { a: 'string' }, initial: { a: '' } } } } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.code)).toContain('IR614');
    expect(existsSync(join(root, 'state', 'cart.json'))).toBe(false);
  });

  test('an owner that names its own tier is refused', () => {
    const answer = registry.register({ owners: { cart: { ...cart, tier: 'always' } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.code)).toContain('IR616');
  });

  test('a name that is not safe for a file is refused', () => {
    for (const bad of ['../x', 'tiers', 'app', 'two words']) {
      const answer = registry.register({ owners: { [bad]: cart } });
      expect(answer.accepted).toBe(false);
    }
  });

  test('an owner can be taken away', () => {
    registry.register({ owners: { cart } });
    const answer = registry.register({ owners: { cart: null } });
    expect(answer.accepted).toBe(true);
    expect(existsSync(join(root, 'state', 'cart.json'))).toBe(false);
  });

  test('a slice that an owner has is changed through the owner, not the old central file', () => {
    const answer = registry.register({ state: { session: { purpose: 'x', shape: { a: 'string' }, initial: { a: '' } } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('"session"');
  });

  test('a new slice in the old central file is accepted with a warning', () => {
    const answer = registry.register({ state: { wizard: { purpose: 'x', shape: { step: 'string' }, initial: { step: '' } } } });
    expect(answer.accepted).toBe(true);
    expect(answer.problems.map(problem => problem.code)).toEqual(['IR625']);
    expect(existsSync(join(root, 'contract', 'state.json'))).toBe(true);
  });
});

describe('only the maintainer may change the tiers file', () => {
  test('the write key, a writer who is not the maintainer, and a caller with no say are refused with IR901', () => {
    const before = readFileSync(join(root, 'state', 'tiers.json'), 'utf8');
    for (const options of [{ who: 'write-key' }, { who: 'someone', maintainer: false }, {}]) {
      const answer = registry.register({ tiers: { always: ['session', 'atoms'] } }, options);
      expect(answer.accepted).toBe(false);
      expect(answer.problems[0]?.code).toBe('IR901');
      expect(answer.problems[0]?.message).toBe('Only the maintainer may change state/tiers.json, which decides what loads on every page.');
    }
    expect(readFileSync(join(root, 'state', 'tiers.json'), 'utf8')).toBe(before);
  });

  test('the whole change is refused, not just the tiers part', () => {
    const answer = registry.register({ tiers: { always: ['session'] }, owners: { cart } }, { who: 'write-key' });
    expect(answer.accepted).toBe(false);
    expect(existsSync(join(root, 'state', 'cart.json'))).toBe(false);
  });

  test('the maintainer\'s change goes on to the check', () => {
    expect(registry.register({ tiers: { always: ['session', 'cart'] } }, { who: 'jc', maintainer: true }).problems.map(problem => problem.code)).toContain('IR617');
    const answer = registry.register({ tiers: { always: ['session', 'atoms'] } }, { who: 'jc', maintainer: true });
    expect(answer.accepted).toBe(true);
    expect(registry.definition.tiers.always).toEqual(['session', 'atoms']);
  });
});

describe('only the maintainer may change an owner\'s code (#93, IR902)', () => {
  const signup = (code?: Record<string, string>): Record<string, unknown> => ({
    purpose: 'Starting a free trial.',
    actions: { 'signup.start': { purpose: 'Starts a free trial with what was typed.', call: 'signup.start' } },
    ...(code === undefined ? {} : { code }),
  });

  test('pointing an owner at other code, taking its code away, or giving a new owner code is refused for anyone but the maintainer', () => {
    const before = readFileSync(join(root, 'state', 'signup.json'), 'utf8');
    for (const options of [{ who: 'write-key' }, { who: 'someone', maintainer: false }, {}]) {
      for (const change of [{ owners: { signup: signup({ web: 'other.ts' }) } }, { owners: { signup: signup() } }, { owners: { signup: null } }, { owners: { cart: { ...cart, code: { web: 'signup.ts' } } } }]) {
        const answer = registry.register(change as never, options);
        expect(answer.accepted).toBe(false);
        expect(answer.problems.map(problem => problem.code)).toContain('IR902');
      }
    }
    expect(readFileSync(join(root, 'state', 'signup.json'), 'utf8')).toBe(before);
  });

  test('a change to an owner that keeps its code as it is goes on as before', () => {
    const answer = registry.register({ owners: { signup: { ...signup({ web: 'signup.ts' }), purpose: 'Starting a free trial, in one step.' } } } as never, { who: 'write-key' });
    expect(answer.problems.map(problem => problem.code)).not.toContain('IR902');
    expect(answer.accepted).toBe(true);
  });

  test('the maintainer may change it, and the check still runs', () => {
    const answer = registry.register({ owners: { cart: { ...cart, code: { web: 'missing.ts' } } } } as never, { who: 'jc', maintainer: true });
    expect(answer.problems.map(problem => problem.code)).not.toContain('IR902');
  });
});

describe('who counts as a maintainer', () => {
  test('a bare login, or an entry with more parts, matches no one', () => {
    expect(mayMaintain(['jc'], 'jc', 7)).toBe(false);
    expect(mayMaintain(['jc:'], 'jc', 7)).toBe(false);
    expect(mayMaintain(['jc:7:x'], 'jc', 7)).toBe(false);
  });

  test('both the login and the account number must match', () => {
    expect(mayMaintain(['jc:7'], 'JC', 7)).toBe(true);
    expect(mayMaintain(['other:1', ' Jc:7 '], 'jc', 7)).toBe(true);
    // The login matches but the account is not the one named: a renamed or re-registered login.
    expect(mayMaintain(['jc:7'], 'jc', 8)).toBe(false);
    expect(mayMaintain(['other:7'], 'jc', 7)).toBe(false);
    expect(mayMaintain([], 'jc', 7)).toBe(false);
  });
});
