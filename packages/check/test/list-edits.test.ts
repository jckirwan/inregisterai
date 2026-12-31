import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The list edits of an action's `sets` (0187). */
const bind = (path: string) => ({ $bind: path });
const item = { type: 'object', properties: { key: { type: 'string' }, message: { type: 'string' } }, required: ['key', 'message'] };

function said(value: unknown, list: unknown = { type: 'array', items: item }): string[] {
  return codes(
    checkWith(d => {
      const slices = { notes: { purpose: 'Test.', shape: { type: 'object', properties: { list } }, initial: { list: [] } } };
      const actions = { 'notes.edit': { purpose: 'Test.', takes: { type: 'object', properties: { key: { type: 'string' }, message: { type: 'string' } }, required: ['key', 'message'] }, sets: { 'notes.list': value } } };
      Object.assign(d.contract.state as object, slices);
      Object.assign(d.contract.actions as object, actions);
      (d.owners as Record<string, unknown>)['notes'] = { name: 'notes', file: 'state/notes.json', purpose: 'Test.', slices, actions, extra: [] };
    }),
  ).filter(code => code.startsWith('IR3') || code.startsWith('IR6'));
}

describe('a list edit in sets', () => {
  const whole = { key: bind('args.key'), message: bind('args.message') };
  test('the three edits pass', () => {
    expect(said({ $put: whole })).toEqual([]);
    expect(said({ $change: { key: bind('args.key'), message: 'Done' } })).toEqual([]);
    expect(said({ $drop: bind('args.key') })).toEqual([]);
  });
  test('a $put gives every field an item needs', () => {
    expect(said({ $put: { key: bind('args.key') } })).toContain('IR362');
  });
  test('an edit names its item', () => {
    expect(said({ $change: { message: bind('args.message') } })).toContain('IR362');
  });
  test('one edit at a time, on a list of groups with a key', () => {
    expect(said({ $put: whole, $drop: 'a' })).toContain('IR362');
    expect(said({ $put: whole }, { type: 'array', items: { type: 'string' } })).toContain('IR362');
  });
  test('each field fits the item', () => {
    expect(said({ $change: { key: bind('args.key'), message: 5 } })).toContain('IR610');
    expect(said({ $change: { key: bind('args.key'), nothing: 'x' } })).toContain('IR362');
    expect(said({ $change: { key: bind('args.nothing') } })).toContain('IR609');
  });
});

describe('a timed note from a list the page keeps', () => {
  const press = (raise: boolean) => ({ use: 'button', props: { iconframe: 'square', icon: 'close' }, text: { label: bind('text.close') }, ...(raise ? { on: { press: { raise: 'close', args: { key: bind('note.key') } } } } : {}) });
  const notes = (raise: boolean) =>
    codes(
      checkWith(d =>
        addComposite(d, {
          name: 'two-notes',
          level: 'block',
          props: { type: 'object', properties: { notes: { type: 'array', items: item } } } as never,
          text: { close: { shape: 'plain', required: true, purpose: 'Closes.' } },
          events: { close: { type: 'object', properties: { key: { type: 'string' } } } },
          composition: [{ use: 'card', each: bind('props.notes'), as: 'note', key: bind('note.key'), behaviours: [{ use: 'timed-dismiss', with: { active: true } }], slots: { body: [press(raise)] } }],
        }),
      ),
    );
  test('has its way out in a press that raises the card event', () => {
    expect(notes(true)).not.toContain('IR153');
  });
  test('and none without it', () => {
    expect(notes(false)).toContain('IR153');
  });
});
