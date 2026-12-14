import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const bind = (path: string): { $bind: string } => ({ $bind: path });

/** An edit window: an overlay on the stack whose button does the steps it is given, in order. */
const editor = (steps: unknown, change: Partial<Omit<BlockCard, 'file' | 'kind' | 'purpose'>> = {}): Omit<BlockCard, 'file' | 'kind' | 'purpose'> => ({
  name: 'editor',
  level: 'molecule',
  local: { saved: { shape: { type: 'boolean' }, start: false } },
  events: { saved: { type: 'object', properties: { saved: { type: 'boolean' } } } },
  composition: [
    {
      use: 'overlay',
      handle: 'window',
      text: { label: words },
      behaviours: [{ use: 'trap-focus', with: { active: bind('open.window') } }],
      slots: { body: [{ use: 'button', text: { label: words }, on: { press: steps } } as unknown as CompositionNode] },
    },
  ],
  ...change,
});

describe('several steps for one event', () => {
  test('a list of steps passes when each step does', () => {
    expect(
      checkWith(d => {
        addComposite(d, editor([{ set: { 'local.saved': true } }, { raise: 'saved', args: { saved: bind('local.saved') } }, { close: 'window' }]));
        addPage(d, [{ use: 'button', text: { label: words }, on: { press: [{ action: 'atoms.send' }, { open: 'edit' }] } }, { use: 'editor', handle: 'edit', on: { saved: [{ action: 'atoms.send' }, { close: 'edit' }] } }], { activates: ['atoms'] });
      }),
    ).toEqual([]);
  });

  test('each step is held to its own rules, and the problem names its place in the list', () => {
    const local = checkWith(d => addComposite(d, editor([{ close: 'window' }, { set: { 'local.nothing': true } }], { events: {} })));
    expect(codes(local)).toEqual(['IR309']);
    expect(local[0]?.where).toContain('.on.press[1].set.local.nothing');
    const raised = checkWith(d => addComposite(d, editor([{ raise: 'saved' }, { raise: 'gone' }, { close: 'window' }])));
    expect(codes(raised)).toEqual(['IR146']);
    expect(raised[0]?.where).toContain('.on.press[1]');
    const action = checkPage([{ use: 'button', text: { label: words }, on: { press: [{ action: 'atoms.send' }, { action: 'atoms.nothing' }] } }]);
    expect(codes(action)).toContain('IR110');
    expect(action.find(one => one.code === 'IR110')?.where).toContain('.on.press[1]');
    const handle = checkPage([{ use: 'button', text: { label: words }, on: { press: [{ action: 'atoms.send' }, { open: 'nowhere' }] } }]);
    expect(codes(handle)).toContain('IR304');
  });

  test('a close and a raise inside a list count as a way out and as raising the event', () => {
    // The close in the list is the trap's way out (IR153), and the raise is what raises "saved" (IR155).
    expect(checkWith(d => addComposite(d, editor([{ raise: 'saved' }, { close: 'window' }])))).toEqual([]);
    // Without the close nothing sets it back.
    expect(codes(checkWith(d => addComposite(d, editor([{ raise: 'saved' }]))))).toEqual(['IR153']);
  });

  test('IR148 a second overlay opened from inside one, from a list', () => {
    const overlay = (handle: string, inside: readonly CompositionNode[]): CompositionNode => ({ use: 'overlay', handle, text: { label: words }, slots: { body: inside } });
    const problems = checkPage([overlay('edit', [{ use: 'button', text: { label: words }, on: { press: [{ close: 'edit' }, { open: 'other' }] } }]), overlay('other', [{ use: 'button', text: { label: words }, on: { press: { close: 'other' } } }])]);
    expect(codes(problems)).toEqual(['IR148']);
    expect(problems[0]?.where).toContain('.on.press[1]');
  });

  test('IR160 an empty list of steps, or a step that is itself a list', () => {
    const empty = checkPage([{ use: 'button', text: { label: words }, on: { press: [] } }]);
    expect(codes(empty)).toEqual(['IR160']);
    expect(empty[0]?.message).toBe('"test-page" gives "press" on "button" an empty list of steps, so the event does nothing.');
    const nested = checkPage([{ use: 'button', text: { label: words }, on: { press: [{ action: 'atoms.send' }, [{ action: 'atoms.send' }]] } } as unknown as CompositionNode]);
    expect(codes(nested)).toContain('IR160');
  });
});
