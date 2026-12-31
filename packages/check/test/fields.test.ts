import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { SAMPLE, addComposite, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'signup.name' } as const;

const label = (name: unknown): CompositionNode => ({ use: 'field-label', props: { for: name }, text: { text: words } });
const hint = (name: unknown): CompositionNode => ({ use: 'field-hint', props: { for: name }, text: { text: words } });
const area = (name: unknown): CompositionNode => ({ use: 'text-area', props: { field: name, name: 'notes' } });

describe('fields and their labels', () => {
  test('a field with a label, a hint and an error pointing at it is fine', () => {
    expect(checkPage([label('notes'), area('notes'), hint('notes'), { use: 'field-error', props: { for: 'notes' }, text: { text: words } }])).toEqual([]);
  });

  test('IR118 a field with no label of its own and no field-label', () => {
    const problems = checkPage([area('notes')]);
    expect(codes(problems)).toEqual(['IR118']);
    expect(problems[0]?.message).toBe('"test-page" uses "text-area" for the field "notes" with no label. A screen reader would not be able to name it.');
    expect(problems[0]?.fix).toBe('Add a "field-label" to "test-page" with "for" set to "notes".');
  });

  test('a select with its label inside needs no field-label, and without it does', () => {
    const select = (props: Record<string, string>, text: Record<string, unknown> = {}): CompositionNode => ({ use: 'select', props: { field: 'size', name: 'size', ...props }, text } as CompositionNode);
    expect(codes(checkPage([select({ labelplace: 'inside' }, { label: words })]))).toEqual([]);
    expect(codes(checkPage([select({})]))).toEqual(['IR118']);
  });

  test('IR118 a hint is not a label', () => {
    expect(codes(checkPage([area('notes'), hint('notes')]))).toEqual(['IR118']);
  });

  test('IR117 a label that points at a field that is not there', () => {
    const problems = checkPage([label('note'), label('notes'), area('notes')]);
    expect(codes(problems)).toEqual(['IR117']);
    expect(problems[0]?.where).toBe('pages/test.json: composition[0].slots.main[0].props.for');
    expect(problems[0]?.fix).toBe('Use the "field" setting of a field in "test-page". It has "notes".');
  });

  test('a block with its own required label needs no field-label, and a hint can still point at it', () => {
    const tick: CompositionNode = { use: 'checkbox', props: { name: 'terms', field: 'terms' }, text: { label: words } };
    expect(checkPage([tick, hint('terms')])).toEqual([]);
  });

  test('inside a composite, a label and a field bound to the same setting match', () => {
    const bound = { $bind: 'props.field' };
    const problems = checkWith(d =>
      addComposite(d, {
        name: 'labelled-area',
        level: 'block',
        props: { type: 'object', properties: { field: { type: 'string' } }, required: ['field'] },
        composition: [label(bound), area(bound)],
      }),
    );
    expect(problems).toEqual([]);
  });

  test('IR203 a spoken label that is required cannot be left out', () => {
    const spoken: Readonly<Record<string, string>> = {
      button: 'label',
    };
    for (const [block, slot] of Object.entries(spoken)) {
      expect(SAMPLE.entries[block]?.text?.[slot]?.required).toBe(true);
      const props = { iconframe: 'padded', icon: 'add' };
      expect(codes(checkPage([{ use: block, props }]))).toEqual(['IR203']);
    }
  });
});

describe('two fields with one field (issue 375)', () => {
  const choice = (value: string, extra: object = {}): CompositionNode => ({ use: 'radio', props: { name: 'plan', field: 'plan', value }, text: { label: words }, ...extra }) as CompositionNode;

  test('IR186 two radios always drawn with the same field', () => {
    const problems = checkPage([choice('a'), choice('b')]);
    expect(codes(problems)).toEqual(['IR186']);
    expect(problems[0]?.where).toBe('pages/test.json: composition[0].slots.main[1].props.field');
  });

  test('two that take turns with when may share one', () => {
    const shown = { $bind: 'state.session.signedIn' };
    expect(codes(checkPage([choice('a', { when: shown }), choice('b', { when: shown, otherwise: [choice('c')] })]))).not.toContain('IR186');
  });
});

describe('a bind path', () => {
  const deep = (parts: number): CompositionNode => ({ use: 'text', text: { text: { $bind: `content.title${'.a'.repeat(parts - 2)}` } } });

  test('of more than 64 parts is refused, and nothing longer than that is followed', () => {
    const problems = checkPage([deep(65)]);
    const [refused] = problems.filter(problem => problem.code === 'IR329');
    expect(refused?.message).toBe('"test-page" names a path of 65 parts, and a path has at most 64.');
    expect(refused?.where).toContain('composition[0]');
    expect(problems.every(problem => problem.message.length < 400)).toBe(true);
  });

  test('of 64 parts is read as any other', () => {
    expect(codes(checkPage([deep(64)]))).not.toContain('IR329');
  });

  test('the path a `sets` writes to is held to the same', () => {
    const path = `notes${'.a'.repeat(5000)}`;
    const problems = checkWith((d: Mutable<Definition>) => Object.assign(d.contract.actions, { deepen: { purpose: 'Test.', sets: { [path]: true } } }));
    expect(problems.filter(problem => problem.code === 'IR329').map(problem => problem.where)).toEqual(['contract/actions.json: deepen: sets']);
    expect(problems.every(problem => problem.message.length < 600)).toBe(true);
  });
});
