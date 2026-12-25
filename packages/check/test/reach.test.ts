import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import type { Definition } from '@inregister/definition';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/**
 * A composition is an open arrangement (0053, answer 6): a use may set any setting on any handle of the composition it uses,
 * still held to the brand's steps. The application owner may lock a setting in their own registry (`locks.json`).
 */

/** Lets a test write a node the types would refuse. */
function raw(node: object): CompositionNode {
  return node as CompositionNode;
}

const word = { $word: 'plans.choose' };
/** The sample's select-field: a select with the handle "choice", tied to its label. */
const field = (reach: Readonly<Record<string, unknown>>, props: Readonly<Record<string, unknown>> = {}): CompositionNode =>
  raw({ use: 'select-field', props: { name: 'size', ...props }, text: { label: word }, reach: { choice: reach }, slots: { options: [] } });

/** A label and a select named "choice", whose tap step is bound to the composition's own setting `from`. */
const picked = (from: string): CompositionNode[] => [
  raw({
    use: 'stack',
    slots: {
      items: [
        { use: 'field-label', props: { for: { $bind: 'handle.choice' } }, text: { text: word } },
        { use: 'select', handle: 'choice', props: { field: { $bind: 'handle.choice' }, name: 'size', tap: { $bind: `props.${from}` } }, slots: { options: [] } },
      ],
    },
  }),
];

/** A composition whose select takes its tap step from the composition's own setting, `size`. */
function addPicker(definition: Mutable<Definition>, extra: Partial<BlockCard> = {}): void {
  addComposite(definition, {
    name: 'size-picker',
    level: 'block',
    props: { type: 'object', properties: { size: { type: 'string', enum: ['compact', 'roomy'], scale: 'tap' } }, required: [] },
    composition: picked('size'),
    ...extra,
  });
}

function lock(definition: Mutable<Definition>, locks: unknown): void {
  (definition as { locks?: unknown }).locks = locks;
}

describe('a use sets a setting on a handle of a composition (0053)', () => {
  test('a step on a handle is fine', () => {
    expect(codes(checkPage([field({ tap: 'roomy' })]))).toEqual([]);
  });

  test('IR305 a handle the composition does not have is refused, with the handles it has', () => {
    const problems = checkPage([raw({ use: 'select-field', props: { name: 'size' }, text: { label: word }, reach: { chioce: { tap: 'roomy' } }, slots: { options: [] } })]);
    expect(codes(problems)).toEqual(['IR305']);
    expect(problems[0]?.message).toBe('"test-page" sets "chioce.tap" on "select-field", but "select-field" has no part with the handle "chioce".');
    expect(problems[0]?.fix).toBe('Use a handle "select-field" gives one of its parts: "choice".');
    expect(problems[0]?.where).toEndWith('.reach.chioce');
  });

  test('IR305 a setting the part does not take is refused, with the settings it takes', () => {
    const problems = checkPage([field({ colour: 'red' })]);
    expect(codes(problems)).toEqual(['IR305']);
    expect(problems[0]?.message).toBe('"test-page" sets "choice.colour" on "select-field", but the part "choice" is a "select", which has no setting called "colour".');
    expect(problems[0]?.fix).toContain('"select" takes ');
    expect(problems[0]?.fix).toContain('"tap"');
  });

  test('IR305 a block with code has no handles to reach', () => {
    const problems = checkPage([raw({ use: 'button', text: { label: word }, reach: { close: { tap: 'roomy' } } })]);
    expect(codes(problems)).toEqual(['IR305']);
    expect(problems[0]?.message).toBe('"test-page" sets "close.tap" on "button", which is a block with code, not a composition, so it has no handles.');
  });

  test('IR305 a setting the composition ties to a part\'s id is refused: the label would lose its field', () => {
    const problems = checkPage([field({ field: 'mine' })]);
    expect(codes(problems)).toEqual(['IR305']);
    expect(problems[0]?.message).toBe('"test-page" sets "choice.field" on "select-field", but "select-field" ties that setting to the id of a part ("@handle.choice"), so the parts it links would lose each other.');
  });

  test('IR305 a handle setting written the wrong way is refused', () => {
    expect(codes(checkPage([raw({ use: 'select-field', props: { name: 'size' }, text: { label: word }, reach: { choice: 'roomy' }, slots: { options: [] } })]))).toEqual(['IR305']);
  });

  test('a handle setting is held to the brand steps by the existing rules: IR105 and IR125', () => {
    const typed = checkPage([field({ tap: '48px' })]);
    expect(codes(typed)).toEqual(['IR125']);
    expect(typed[0]?.message).toBe('"test-page" gives "select" the typed-in value "48px" for "tap". A look is a named step, never a value.');
    expect(typed[0]?.where).toEndWith('.reach.choice.tap');
    expect(codes(checkPage([field({ tap: 'huge' })]))).toEqual(['IR105']);
  });

  test('a handle setting is held to every floor too: a data colour that is not readable as words is refused (IR513)', () => {
    const noted = (tone: string): ReturnType<typeof checkWith> =>
      checkWith(d => {
        addComposite(d, { name: 'noted', level: 'block', composition: [raw({ use: 'text', handle: 'note', text: { text: word } })] });
        addPage(d, [raw({ use: 'noted', reach: { note: { tone } } })]);
      });
    expect(codes(noted('data-1'))).toEqual([]);
    const problems = noted('data-3');
    expect(codes(problems)).toEqual(['IR513']);
    expect(problems[0]?.where).toEndWith('.reach.note.tone');
  });

  test('settings that fight on the part are refused (IR136), with what the composition wrote', () => {
    expect(codes(checkPage([field({ tap: 'roomy', density: 'compact' })]))).toEqual(['IR136']);
  });

  test('a bind on a handle setting reads the page, and must fit', () => {
    const problems = checkPage([field({ tap: { $bind: 'content.nothing' } })], { content: { key: 'pricing', shape: { type: 'object', properties: { nothing: { type: 'number' } } } } });
    expect(codes(problems)).toContain('IR105');
  });
});

describe('IR306 a handle setting and another setting of the use reach one setting of one part', () => {
  test('a setting of the composition bound to the same part setting, and the handle setting, are refused together', () => {
    const problems = checkWith(d => {
      addPicker(d);
      addPage(d, [raw({ use: 'size-picker', props: { size: 'compact' }, reach: { choice: { tap: 'roomy' } } })]);
    });
    expect(codes(problems)).toEqual(['IR306']);
    expect(problems[0]?.message).toBe('"test-page" sets "choice.tap" on "size-picker", and also "size", which "size-picker" hands to the same setting of the same part. Only one of them would show.');
    expect(problems[0]?.fix).toBe('Keep one: "choice.tap" sets the part alone, "size" is the setting "size-picker" offers for it.');
  });

  test('IR142 a card that still writes "passes" is refused, pointing at handles and locks (0053)', () => {
    const problems = checkWith(d => {
      addPicker(d, { passes: { size: 'select.tap' } } as Partial<BlockCard>);
    });
    expect(codes(problems)).toEqual(['IR142']);
    expect(problems[0]?.message).toBe('"size-picker" has "passes", which no longer exists. A setting reaches a part through the part\'s handle, and the owner holds one fixed with a lock.');
    expect(problems[0]?.fix).toContain('locks.json');
  });

  test('either one alone is fine', () => {
    const problems = checkWith(d => {
      addPicker(d);
      addPage(d, [raw({ use: 'size-picker', props: { size: 'compact' } }), raw({ use: 'size-picker', reach: { choice: { tap: 'roomy' } } })]);
    });
    expect(codes(problems)).toEqual([]);
  });
});

describe('locks: the application owner locks a setting in their own registry', () => {
  const REASON = 'Our forms keep one control height, so rows line up.';

  test('the sample ships open: a lock in locks.json that no use breaks is fine', () => {
    expect(codes(checkWith(d => lock(d, { 'select-field': { 'choice.density': REASON } })))).toEqual([]);
  });

  test('IR308 a use that sets a locked setting is refused, with the reason the owner wrote', () => {
    const problems = checkWith(d => {
      lock(d, { 'select-field': { 'choice.tap': REASON } });
      addPage(d, [field({ tap: 'roomy' })]);
    });
    expect(codes(problems)).toEqual(['IR308']);
    expect(problems[0]?.message).toBe(`"test-page" sets "choice.tap" on "select-field", which the owner of this registry locked: ${REASON}`);
    expect(problems[0]?.fix).toBe('Take "choice.tap" off this use, so the part keeps what "select-field" gives it. Only the owner can lift the lock, in locks.json.');
    expect(problems[0]?.where).toEndWith('.reach.choice.tap');
  });

  test('IR308 a setting of the composition that reaches a locked part setting is refused too', () => {
    const problems = checkWith(d => {
      addPicker(d);
      lock(d, { 'size-picker': { 'choice.tap': REASON } });
      addPage(d, [raw({ use: 'size-picker', props: { size: 'roomy' } })]);
    });
    expect(codes(problems)).toEqual(['IR308']);
    expect(problems[0]?.message).toBe(`"test-page" sets "size" on "size-picker", which reaches "choice.tap", locked by the owner of this registry: ${REASON}`);
  });

  test('a lock holds inside a composition too', () => {
    const problems = checkWith(d => {
      lock(d, { 'select-field': { 'choice.tap': REASON } });
      addComposite(d, { name: 'size-row', level: 'block', composition: [field({ tap: 'roomy' })] });
    });
    expect(codes(problems)).toEqual(['IR308']);
  });

  test('IR307 a lock that names nothing real is refused, each with its fix', () => {
    const problems = checkWith(d =>
      lock(d, {
        'no-such-thing': { 'choice.tap': REASON },
        button: { 'label.tap': REASON },
        'select-field': { tap: REASON, 'chioce.tap': REASON, 'choice.colour': REASON, 'choice.density': '' },
      }),
    );
    expect(codes(problems)).toEqual(['IR307', 'IR307', 'IR307', 'IR307', 'IR307', 'IR307']);
    const said = problems.map(problem => problem.message);
    expect(said).toContain('locks.json locks a setting on "no-such-thing", which is not in the shared list.');
    expect(said).toContain('locks.json locks a setting on "button", which is a block with code, not a composition.');
    expect(said).toContain('locks.json locks "tap" on "select-field", which does not name a handle and a setting.');
    expect(said).toContain('locks.json locks "chioce.tap" on "select-field", which has no part with the handle "chioce".');
    expect(said).toContain('locks.json locks "choice.colour" on "select-field", but its part "choice" is a "select", which has no setting called "colour".');
    expect(said).toContain('locks.json locks "choice.density" on "select-field" with no reason.');
    expect(problems.every(problem => problem.where.startsWith('locks.json'))).toBe(true);
  });

  test('IR307 a locks file that is not a map of compositions is refused', () => {
    expect(codes(checkWith(d => lock(d, ['select-field'])))).toEqual(['IR307']);
    expect(codes(checkWith(d => lock(d, { 'select-field': 'all' })))).toEqual(['IR307']);
  });
});

describe('a setting of a part written as the composition\'s own (issue 375)', () => {
  const on = (props: Readonly<Record<string, unknown>>) => checkPage([raw({ use: 'select-field', props: { name: 'size', ...props }, text: { label: word }, slots: { options: [] } })]);

  test('IR105 says which part takes it', () => {
    const [problem] = on({ tap: 'roomy' });
    expect(problem?.code).toBe('IR105');
    expect(problem?.fix).toContain('write "choice.tap"');
  });

  test('IR105 says a dotted name in the long form goes under reach', () => {
    const [problem] = on({ 'choice.tap': 'roomy' });
    expect(problem?.code).toBe('IR105');
    expect(problem?.fix).toContain('"reach": { "choice": { "tap": ... } }');
  });
});

describe('a menu opened by an icon alone (issue 375)', () => {
  test('its button takes its look from the use', () => {
    const menu = raw({ use: 'menu', text: { label: word }, reach: { trigger: { icon: 'ellipsis', iconalone: true, iconsize: 'small', emphasis: 'quiet' } }, slots: { items: [{ use: 'button', text: { label: word } }] } });
    expect(codes(checkPage([menu]))).toEqual([]);
  });
});

describe('a count on the button of a popover (issue 375)', () => {
  const popover = (props: Readonly<Record<string, unknown>>, trigger: Readonly<Record<string, unknown>>) =>
    codes(checkPage([raw({ use: 'popover', props, text: { label: word, badgelabel: word }, ...(Object.keys(trigger).length > 0 ? { reach: { trigger } } : {}), slots: { body: [{ use: 'divider' }] } })]));

  test('takes a tone from the popover or on its trigger, and sits on an icon', () => {
    expect(popover({ badgecount: 1, badgetone: 'danger' }, {})).toEqual([]);
    expect(popover({ badgecount: 1 }, { badgetone: 'danger' })).toEqual([]);
    expect(popover({ badgecount: 1 }, { badgetone: 'danger', icon: 'menu', iconframe: 'square' })).toEqual([]);
  });

  test('IR136 a tone with no count at all is still refused', () => {
    expect(codes(checkPage([raw({ use: 'popover', text: { label: word }, reach: { trigger: { badgetone: 'danger' } }, slots: { body: [{ use: 'divider' }] } })]))).toEqual(['IR136']);
  });
});
