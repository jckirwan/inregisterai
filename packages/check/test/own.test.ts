import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const bind = (path: string): { $bind: string } => ({ $bind: path });

/** A composition that holds a value of its own, shows it, and changes it from a button. */
const counter = (change: Partial<Omit<BlockCard, 'file' | 'kind' | 'purpose'>> = {}): Omit<BlockCard, 'file' | 'kind' | 'purpose'> => ({
  name: 'marker',
  level: 'block',
  local: { marked: { shape: { type: 'boolean' }, start: false } },
  events: { marked: {} },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text', when: bind('local.marked'), text: { text: words } },
          { use: 'button', text: { label: words }, on: { press: { set: { 'local.marked': true } } } },
          { use: 'button', text: { label: words }, on: { press: { raise: 'marked' } } },
        ],
      },
    },
  ],
  ...change,
});

/** An overlay on the stack, named, with what it holds. */
const overlay = (handle: string, inside: readonly CompositionNode[] = [{ use: 'button', text: { label: words }, on: { press: { close: handle } } }], props: Record<string, unknown> = {}): CompositionNode => ({
  use: 'overlay',
  handle,
  text: { label: words },
  ...(Object.keys(props).length === 0 ? {} : { props }),
  slots: { body: inside },
});

describe('what a composition owns itself, and the overlay stack (0053, answer 4)', () => {
  test('a composition reads, sets and raises what it declares, and a page answers its event', () => {
    expect(
      checkWith(d => {
        addComposite(d, counter());
        addPage(d, [{ use: 'marker', on: { marked: { action: 'atoms.send' } } }], { activates: ['atoms'] });
      }),
    ).toEqual([]);
  });

  test('IR309 a local value read or set that the card does not declare, or set to the wrong shape', () => {
    const read = checkWith(d => addComposite(d, counter({ events: {}, composition: [{ use: 'text', when: bind('local.shown'), text: { text: words } }] })));
    expect(codes(read)).toEqual(['IR309']);
    expect(read[0]?.message).toBe('"marker" reads "local.shown", but its card declares no local value "shown".');
    expect(read[0]?.fix).toContain('local.marked');
    const set = checkWith(d => addComposite(d, counter({ events: {}, composition: [{ use: 'button', text: { label: words }, on: { press: { set: { 'local.shown': true } } } }] })));
    expect(codes(set)).toEqual(['IR309']);
    const shape = checkWith(d => addComposite(d, counter({ events: {}, composition: [{ use: 'button', text: { label: words }, on: { press: { set: { 'local.marked': 'yes' } } } }] })));
    expect(codes(shape)).toEqual(['IR309']);
    const start = checkWith(d => addComposite(d, counter({ local: { marked: { shape: { type: 'boolean' }, start: 'no' } } })));
    expect(codes(start)).toEqual(['IR309']);
    // A page holds no local values.
    expect(codes(checkPage([{ use: 'button', text: { label: words }, on: { press: { set: { 'local.x': true } } } }]))).toEqual(['IR309']);
  });

  test('IR350 a local value written as state is (type and initial) is refused, and the check does not stop', () => {
    const wrong = { marked: { type: 'boolean', initial: false } } as unknown as NonNullable<BlockCard['local']>;
    const problems = checkWith(d => addComposite(d, counter({ local: wrong, events: {}, composition: [{ use: 'button', text: { label: words }, on: { press: { set: { 'local.marked': 'yes' } } } }] })));
    expect(codes(problems)).toEqual(['IR350']);
    expect(problems[0]?.message).toContain('"type" and "initial" and no "shape"');
    expect(problems[0]?.fix).toContain('"shape": "boolean", "start": false');
  });

  test('IR303 says the second road: declare the value under local', () => {
    const problems = checkWith(d => addComposite(d, counter({ composition: [{ use: 'text', when: bind('state.atoms.sent'), text: { text: words } }], events: {} })));
    expect(codes(problems)).toEqual(['IR303']);
    expect(problems[0]?.fix).toContain('declare it under "local"');
  });

  test('IR145 a value that is both passed in and local', () => {
    const both = checkWith(d => addComposite(d, counter({ props: { type: 'object', properties: { marked: { type: 'boolean' } } } })));
    expect(codes(both)).toEqual(['IR145']);
    const passed = checkWith(d => {
      addComposite(d, counter());
      addPage(d, [{ use: 'marker', props: { marked: true } }]);
    });
    expect(codes(passed)).toEqual(['IR145']);
    expect(passed[0]?.message).toBe('"test-page" passes "marked" to "marker", but "marker" keeps "marked" as a local value of its own. A value has one owner.');
  });

  test('IR146 raising an event the card does not list, or from a page; IR110 still refuses a missing action', () => {
    expect(codes(checkWith(d => addComposite(d, counter({ events: {} }))))).toEqual(['IR146']);
    expect(codes(checkPage([{ use: 'button', text: { label: words }, on: { press: { raise: 'saved' } } }]))).toEqual(['IR146']);
    expect(codes(checkPage([{ use: 'button', text: { label: words }, on: { press: { action: 'atoms.nothing' } } }]))).toContain('IR110');
  });

  test('the overlay stack: open, close and @open by handle, from the page and from inside a composition', () => {
    expect(
      checkPage([
        { use: 'button', text: { label: words }, on: { press: { open: 'edit' } } },
        { use: 'text', when: bind('open.edit'), text: { text: words } },
        { use: 'text', when: bind('overlays.open'), text: { text: words } },
        overlay('edit', [{ use: 'button', text: { label: words }, on: { press: { open: 'sure' } } }, { use: 'confirm-overlay', handle: 'sure', text: { title: words, message: words, done: words }, on: { done: { close: 'sure' } } }]),
      ]),
    ).toEqual([]);
  });

  test('IR147 an overlay with no handle, given open, or a handle that is not an overlay', () => {
    const bare: CompositionNode = { use: 'overlay', text: { label: words }, slots: { body: [] } };
    expect(codes(checkPage([bare]))).toEqual(['IR147']);
    expect(codes(checkPage([{ ...overlay('edit'), props: { open: true } }]))).toEqual(['IR147']);
    expect(codes(checkPage([{ use: 'button', handle: 'go', text: { label: words }, on: { press: { open: 'go' } } }]))).toEqual(['IR147']);
    expect(codes(checkPage([{ use: 'text', handle: 'go', when: bind('open.go'), text: { text: words } }]))).toEqual(['IR147']);
    expect(codes(checkPage([{ use: 'button', text: { label: words }, on: { press: { open: 'nowhere' } } }]))).toEqual(['IR304']);
  });

  test('IR148 a second overlay that is not stacking, opened from inside an open one', () => {
    const inside = [{ use: 'button', text: { label: words }, on: { press: { open: 'other' } } }] as const;
    const problems = checkPage([overlay('edit', inside), overlay('other')]);
    expect(codes(problems)).toEqual(['IR148']);
    expect(problems[0]?.message).toBe('"test-page" opens "other" from inside the overlay "edit", but "other" is not marked stacking, so the overlay stack would refuse it while "edit" is open.');
    // Marked stacking, it may.
    expect(checkPage([overlay('edit', inside), overlay('other', undefined, { stacking: true })])).toEqual([]);
  });

  test('IR148 a dialog is refused from inside an overlay unless its use is stacking', () => {
    const dialog = (more: Record<string, unknown>) => ({ use: 'dialog', handle: 'other', props: more, text: { title: words, closelabel: words } });
    const inside = [{ use: 'button', text: { label: words }, on: { press: { open: 'other' } } }] as const;
    expect(codes(checkPage([overlay('edit', inside), dialog({})]))).toEqual(['IR148']);
    expect(codes(checkPage([overlay('edit', inside), dialog({ stacking: true })]))).toEqual([]);
  });

  test('IR149 an overlay with neither a label nor labelledby pointing at a handle', () => {
    const nameless: CompositionNode = { use: 'overlay', handle: 'edit', slots: { body: [{ use: 'button', text: { label: words }, on: { press: { close: 'edit' } } }] } };
    expect(codes(checkPage([nameless]))).toEqual(['IR149']);
    expect(codes(checkPage([{ ...nameless, props: { labelledby: 'someone' } }]))).toEqual(['IR149']);
    const titled: CompositionNode = { ...nameless, props: { labelledby: bind('handle.title') }, slots: { body: [{ use: 'heading', handle: 'title', text: { text: words } }, ...(nameless.slots?.['body'] ?? [])] } };
    expect(checkPage([titled])).toEqual([]);
  });
});
