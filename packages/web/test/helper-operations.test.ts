import { describe, expect, test } from 'bun:test';
import { expandValue } from '@inregister/definition';
import { answerOwn } from '../src/render/local.ts';
import { resolveValue } from '../src/render/resolve.ts';
import type { LocalFrame, Scope } from '../src/render/resolve.ts';

/** A scope with local values only, as a drawn copy of a composition has, and the loop variables given. */
function scopeWith(values: Record<string, unknown>, vars: Record<string, unknown> = {}, props: Record<string, unknown> = {}): Scope {
  const local: LocalFrame = { values, set: (name, value) => void (values[name] = value), raise: () => undefined };
  return { props, text: {}, content: undefined, data: {}, state: undefined, vars, slots: {}, local };
}

/** Each step as a writer puts it in a card, in the shorthand, turned into the long form the runtime reads. */
const step = (set: Record<string, unknown>): { set: Record<string, unknown> } => ({ set: Object.fromEntries(Object.entries(set).map(([path, value]) => [path, expandValue(value)])) });

describe('the helpers of 0069 in the live runtime, written in the shorthand', () => {
  test('a transfer moves every ticked item across in three steps, each reading the values as the step before left them', () => {
    const values: Record<string, unknown> = {
      left: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }, { key: 'c', label: 'C' }],
      right: [{ key: 'z', label: 'Z' }],
      ticked: ['c', 'a'],
    };
    const scope = scopeWith(values);
    const move = [
      step({ 'local.right': { '@local.right': 'added', with: { '@local.left': 'kept', keys: '@local.ticked' } } }),
      step({ 'local.left': { '@local.left': 'dropped', keys: '@local.ticked' } }),
      step({ 'local.ticked': [] }),
    ];
    for (const one of move) answerOwn(one, scope, undefined);
    // The target keeps its own order, then the moved items in the order the source held them.
    expect(values).toEqual({
      left: [{ key: 'b', label: 'B' }],
      right: [{ key: 'z', label: 'Z' }, { key: 'a', label: 'A' }, { key: 'c', label: 'C' }],
      ticked: [],
    });
    // Moving back is the same three steps the other way, and an item never appears twice.
    values['ticked'] = ['a', 'z'];
    answerOwn(step({ 'local.left': { '@local.left': 'added', with: { '@local.right': 'kept', keys: '@local.ticked' } } }), scope, undefined);
    answerOwn(step({ 'local.left': { '@local.left': 'added', with: { '@local.right': 'kept', keys: '@local.ticked' } } }), scope, undefined);
    expect(values['left']).toEqual([{ key: 'b', label: 'B' }, { key: 'z', label: 'Z' }, { key: 'a', label: 'A' }]);
  });

  test('a stepper marks a step done when its place is before the current one', () => {
    const steps = [{ key: 'account' }, { key: 'address' }, { key: 'pay' }, { key: 'done' }];
    const done = expandValue({ '@props.active': 'compare', is: 'above', than: { '@step.key': 'place-of', in: '@props.steps' } });
    const marks = (active: number): boolean[] => steps.map(one => resolveValue(done, scopeWith({}, { step: one }, { steps, active })) as boolean);
    expect(marks(1)).toEqual([false, false, false, false]);
    expect(marks(3)).toEqual([true, true, false, false]);
    expect(marks(5)).toEqual([true, true, true, true]);
  });

  test('a set step can use a value worked out from two other local values', () => {
    const values: Record<string, unknown> = { a: 2, b: 5, total: 0 };
    answerOwn(step({ 'local.total': { '@local.a': 'plus', by: '@local.b', most: 6 } }), scopeWith(values), undefined);
    expect(values['total']).toBe(6);
  });
});
