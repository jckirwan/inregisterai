/**
 * A name every object has (`constructor`, `toString`, `__proto__`) is a name nobody gave, unless somebody did. A backend's
 * answer may hold a field of any name, and a helper never throws for one.
 */
import { describe, expect, test } from 'bun:test';
import { HELPERS, runHelper } from '../src/helpers.ts';
import { resolveBind, resolveText, resolveValue } from '../src/render/resolve.ts';
import type { Scope } from '../src/render/resolve.ts';
import { stateAt } from '../src/contract/store.ts';
import { SAMPLE_HELPERS } from './sample-helpers.ts';

const INHERITED = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'];

/** What a backend could answer: plain data, with fields named as every object's own workings are. */
const HOSTILE: readonly unknown[] = [
  { toString: 1 },
  { toString: null, valueOf: null },
  { valueOf: 'x', key: { toString: 1 } },
  JSON.parse('{ "__proto__": { "key": "a" }, "constructor": 1 }'),
  JSON.parse('[{ "key": { "toString": 1 }, "day": { "valueOf": 2, "toString": 3 } }, { "key": "b", "day": { "toString": 3 } }, null, 3, "x"]'),
  [[{ toString: 1 }]],
  ...INHERITED,
  '',
  null,
  undefined,
  -1,
  1e308,
];

describe('no helper throws, whatever it is handed', () => {
  for (const [name, helper] of Object.entries(SAMPLE_HELPERS)) {
    test(name, () => {
      const first = helper.cases[0];
      const args = { ...first?.args };
      for (const odd of HOSTILE) {
        expect(() => runHelper(name, odd, args)).not.toThrow();
        for (const arg of Object.keys(helper.takes?.properties ?? {})) {
          for (const value of [first?.value, odd]) expect(() => runHelper(name, value, { ...args, [arg]: odd })).not.toThrow();
        }
      }
    });
  }

  test('the list is every helper the web has', () => {
    expect(Object.keys(SAMPLE_HELPERS).sort()).toEqual(Object.keys(HELPERS).sort());
  });

  test('a group has no tone of its own, whatever its fields are called', () => {
    expect(runHelper('tone-for', { toString: 1 }, {})).toBe(runHelper('tone-for', '', {}));
  });
});

describe('a name nobody gave gives nothing', () => {
  const scope: Scope = { props: {}, text: {}, content: { a: {} }, data: {}, state: { cart: {} }, vars: {}, slots: {}, reach: {} };
  for (const name of INHERITED) {
    test(name, () => {
      for (const path of [`props.${name}`, `content.a.${name}`, `data.${name}`, `state.${name}`, `state.cart.${name}.name`, name, `${name}.name`]) expect(resolveBind(path, scope)).toBeUndefined();
      expect(resolveBind(`slots.${name}`, scope)).toBe(false);
      expect(stateAt({ cart: {} }, `cart.${name}`)).toBeUndefined();
      expect(resolveText({ $word: name }, scope, { id: 'en', words: {} })).toBe('');
      expect(() => runHelper(name, 1, {})).toThrow(`There is no helper named "${name}".`);
      expect(resolveValue({ $bind: 'content.a', via: 'or', args: { else: { $bind: `state.${name}` } } }, scope)).toEqual({});
    });
  }

  test('and a field somebody did give by that name is read', () => {
    expect(resolveBind('content.a.constructor', { ...scope, content: { a: { constructor: 'Ada' } } })).toBe('Ada');
    expect(resolveBind('content.__proto__', { ...scope, content: JSON.parse('{ "__proto__": "Bo" }') })).toBe('Bo');
  });
});
