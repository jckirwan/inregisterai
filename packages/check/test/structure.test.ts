import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { check } from '../src/index.ts';
import { SAMPLE, addComposite, addPage, checkPage, checkWith, codes, entry, nodeAt, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Lets a test write a node the types would refuse. */
function raw(node: object): CompositionNode {
  return node as CompositionNode;
}

const word = { $word: 'plans.choose' } as const;
const heading: CompositionNode = { use: 'heading', text: { text: word } };

describe('the sample definition', () => {
  test('has zero problems', () => {
    expect(check(SAMPLE)).toEqual([]);
  });
});

describe('shared list and structure', () => {
  test('IR100 a load problem becomes an error', () => {
    const problems = checkWith(d => d.loadProblems.push('"button" is in the shared list twice: a.json and b.json'));
    expect(problems.map(p => [p.code, p.severity])).toEqual([['IR100', 'error']]);
  });

  test('IR101 a block that is not in the shared list, with the closest names', () => {
    const problems = checkPage([{ use: 'price-card' }]);
    expect(codes(problems)).toEqual(['IR101']);
    expect(problems[0]?.message).toBe('"test-page" uses a block called "price-card", which is not in the shared list.');
    expect(problems[0]?.fix).toContain('"plan-card"');
  });

  test('IR102 a node with neither use nor outlet, or both', () => {
    expect(codes(checkPage([raw({})]))).toEqual(['IR102']);
    expect(codes(checkPage([raw({ use: 'divider', outlet: 'main' })]))).toEqual(['IR102']);
  });

  test('IR185 a node says screens with a screen size the product has, or nothing (0100)', () => {
    expect(codes(checkPage([raw({ use: 'divider', screens: 'lg' }), raw({ use: 'divider', screens: 'max-md' })]))).toEqual([]);
    expect(codes(checkPage([raw({ use: 'divider', screens: 'phone' })]))).toEqual(['IR185']);
  });

  test('IR103 a block may hold atoms and blocks, never a page (0066)', () => {
    expect(codes(checkWith(d => addComposite(d, { name: 'row-of-people', level: 'block', composition: [{ use: 'person-row', props: { name: 'Ana' } }] })))).not.toContain('IR103');
    const problems = checkWith(d => addComposite(d, { name: 'holds-a-page', level: 'block', composition: [{ use: 'home-page' }] }));
    expect(codes(problems)).toContain('IR103');
    expect(problems.find(problem => problem.code === 'IR103')?.message).toBe('"holds-a-page" is a block and uses "home-page", which is a page. Nothing may hold a page.');
  });

  test('IR177 a level name from before 0066 is read as a block, with a warning and the fix', () => {
    const problems = checkWith(d => {
      (d as { oldNames?: unknown }).oldNames = { levels: [{ name: 'person-row', level: 'molecule', file: 'compositions/person-row.json' }], atomsFolder: true };
    });
    const old = problems.filter(problem => problem.code === 'IR177');
    expect(old.map(problem => problem.severity)).toEqual(['warning', 'warning']);
    expect(old[0]?.message).toBe('"person-row" says it is a molecule. Since 0066 there are three levels: atom, block and page, so it is read as a block.');
    expect(old[0]?.fix).toContain('"level": "block"');
    expect(old[1]?.fix).toBe('Move the folder: rename blocks/ to atoms/. The cards and the code they name need no change.');
  });

  test('IR178 a block that holds itself, straight or through another block, is named once', () => {
    const straight = checkWith(d => addComposite(d, { name: 'loop', level: 'block', composition: [{ use: 'stack', slots: { items: [{ use: 'loop' }] } }] }));
    expect(codes(straight)).toContain('IR178');
    const round = checkWith(d => {
      addComposite(d, { name: 'ping', level: 'block', composition: [{ use: 'pong' }] });
      addComposite(d, { name: 'pong', level: 'block', composition: [{ use: 'ping' }] });
    });
    const named = round.filter(problem => problem.code === 'IR178');
    expect(named).toHaveLength(1);
    expect(named[0]?.message).toMatch(/^"(ping|pong)" holds itself: "(ping|pong)" holds "(ping|pong)" holds "(ping|pong)"\. It could never finish drawing\.$/);
  });

  test('IR104 an atom may not be built out of other entries', () => {
    const problems = checkWith(d => {
      const badge = entry(d, 'badge');
      badge.kind = 'composition';
      badge.composition = [{ use: 'text', text: { text: { $bind: 'text.label' } } }];
    });
    expect(codes(problems)).toContain('IR104');
  });

  test('IR135 inregister.json refuses a key it does not read, and names the keys it may have', () => {
    const problems = checkWith(d => {
      (d as { manifest: Record<string, unknown> }).manifest = { ...d.manifest, defaultLangauge: 'es' };
    });
    expect(codes(problems)).toEqual(['IR135']);
    expect(problems[0]?.message).toBe('inregister.json has the key "defaultLangauge", which the product does not read.');
    expect(problems[0]?.where).toBe('inregister.json: defaultLangauge');
    expect(problems[0]?.fix).toStartWith('Did you mean "defaultLanguage"? The keys it may have are "$schema", "name", ');
  });

  test('IR135 a key inside state is held to the keys state may have', () => {
    const problems = checkWith(d => {
      (d as { manifest: Record<string, unknown> }).manifest = { ...d.manifest, state: { budjet: 4 } };
    });
    expect(codes(problems)).toEqual(['IR135']);
    expect(problems[0]?.message).toBe('inregister.json has the key "state.budjet", which the product does not read.');
    expect(problems[0]?.fix).toBe('Did you mean "budget"? The keys it may have in "state" are "budget".');
  });

  test('IR135 every key the product reads, and $schema, is allowed', () => {
    const problems = checkWith(d => {
      (d as { manifest: Record<string, unknown> }).manifest = { ...d.manifest, $schema: './inregister.schema.json', state: { budget: 6 }, postGenerate: 'true' };
    });
    expect(codes(problems)).toEqual([]);
  });

  test('IR134 a coded block with a slot must say what a framework may do to its children', () => {
    const problems = checkWith(d => {
      Reflect.deleteProperty(entry(d, 'list'), 'children');
      Reflect.set(entry(d, 'form'), 'children', 'sometimes');
    });
    expect(codes(problems)).toEqual(['IR134', 'IR134']);
  });

  test('IR134 a composition with a slot is not asked', () => {
    expect(codes(checkWith(d => Reflect.deleteProperty(entry(d, 'team-list'), 'children')))).toEqual([]);
  });

  test('IR105 a literal setting that does not fit', () => {
    expect(codes(checkPage([{ ...heading, props: { rank: 7 } }]))).toEqual(['IR105']);
  });

  test('IR105 a setting the block does not accept', () => {
    expect(codes(checkPage([{ ...heading, props: { colour: 'red' } }]))).toEqual(['IR105']);
  });

  test('IR105 a bound setting with the wrong shape', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'team-list'), 'body', 0, 'items', 2).props = { person: { $bind: 'props.people' } };
    });
    expect(codes(problems)).toEqual(['IR105']);
  });

  test('IR106 a required setting is missing', () => {
    expect(codes(checkPage([{ use: 'text-field', text: { label: word } }]))).toEqual(['IR106']);
  });

  test('IR107 a slot the block does not have', () => {
    expect(codes(checkPage([{ use: 'card', slots: { footer: [] } }]))).toEqual(['IR107']);
  });

  test('IR108 an outlet for a slot the card does not declare', () => {
    const problems = checkWith(d => addComposite(d, { name: 'frame', level: 'block', composition: [{ use: 'card', slots: { body: [{ outlet: 'side' }] } }] }));
    expect(codes(problems)).toEqual(['IR108']);
  });

  test('IR109 an event the block does not raise', () => {
    expect(codes(checkPage([{ use: 'divider', on: { press: { action: 'session.choosePlan', args: { plan: 'pro' } } } }]))).toEqual(['IR109']);
  });

  test('IR110 an action that does not exist', () => {
    expect(codes(checkPage([{ use: 'button', text: { label: word }, on: { press: { action: 'plans.buy' } } }]))).toEqual(['IR110']);
  });

  test('IR111 each must bind to a list and needs as', () => {
    const data = { data: { plans: { call: 'plans.list' } } };
    expect(codes(checkPage([{ ...heading, each: { $bind: 'data.plans.items' } }], data))).toEqual(['IR111']);
    expect(codes(checkPage([raw({ ...heading, each: 'plans', as: 'plan' })], data))).toEqual(['IR111']);
    const notList = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 1).each = { $bind: 'props.plan.name' };
    });
    expect(codes(notList)).toContain('IR111');
  });

  test('IR144 a repeated list needs a key, read in the item scope', () => {
    const data = { data: { plans: { call: 'plans.list' } } };
    const plan = { use: 'plan-card', each: { $bind: 'data.plans.items' }, as: 'plan', props: { plan: { $bind: 'plan' } }, text: { chooseLabel: word } } as const;
    const none = checkPage([plan], data);
    expect(codes(none)).toEqual(['IR144']);
    expect(none[0]?.message).toBe('"test-page" repeats "plan-card" over "data.plans.items" with no key, so an item cannot keep its place when the list changes.');
    expect(none[0]?.fix).toBe('Add "key" with what tells one item from another, such as { "$bind": "plan.id" }.');
    expect(codes(checkPage([raw({ ...plan, key: 'plan.id' })], data))).toEqual(['IR144']);
    expect(codes(checkPage([{ ...plan, key: { $bind: 'plan.nothing' } }], data))).toEqual(['IR302']);
    expect(codes(checkPage([{ ...plan, key: { $bind: 'plan.id' } }], data))).toEqual([]);
    expect(codes(checkPage([raw({ ...heading, key: { $bind: 'plan.id' } })]))).toEqual(['IR144']);
  });

  test('IR112 when must be a binding, and IR302 when it points at nothing', () => {
    expect(codes(checkPage([raw({ ...heading, when: true })]))).toEqual(['IR112']);
    const problems = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 2).when = { $bind: 'props.plan.onSale' };
    });
    expect(codes(problems)).toEqual(['IR302']);
  });

  test('when may bind to something that exists', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 2).when = { $bind: 'props.picked' };
    });
    expect(problems).toEqual([]);
  });

  test('IR113 what is handed to an action must fit what it takes', () => {
    const button = (args?: Record<string, unknown>): CompositionNode => ({
      use: 'button',
      text: { label: word },
      on: { press: args === undefined ? { action: 'session.choosePlan' } : { action: 'session.choosePlan', args } },
    });
    expect(codes(checkPage([button()]))).toEqual(['IR113']);
    expect(codes(checkPage([button({ plan: 4 })]))).toEqual(['IR113']);
    expect(codes(checkPage([button({ plan: 'pro', extra: true })]))).toEqual(['IR113']);
    expect(checkPage([button({ plan: 'pro' })])).toEqual([]);
  });
});

describe('binding', () => {
  test('IR301 a path that starts with a scope that is not valid there', () => {
    const problems = checkPage([{ use: 'heading', text: { text: { $bind: 'props.title' } } }]);
    expect(codes(problems)).toEqual(['IR301']);
    expect(problems[0]?.fix).toContain('"content"');
  });

  test('IR301 content cannot be used inside a composite', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 0).text = { text: { $bind: 'content.title' } };
    });
    expect(codes(problems)).toEqual(['IR301']);
  });

  test('IR302 a path that leads to something that does not exist', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 0).text = { text: { $bind: 'props.plan.title' } };
    });
    expect(codes(problems)).toEqual(['IR302']);
  });

  test('IR302 data the page does not list, and a text slot the composite does not have', () => {
    expect(codes(checkPage([{ use: 'heading', text: { text: { $bind: 'data.plans.length' } } }]))).toEqual(['IR302']);
    const problems = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 2).text = { label: { $bind: 'text.buyLabel' } };
    });
    expect(codes(problems)).toEqual(['IR302']);
  });

  test('a loop variable is in scope for the node and its children, and not outside', () => {
    const data = { data: { people: { call: 'team.list' } } };
    const name: CompositionNode = { use: 'text', text: { text: { $bind: 'person.name' } } };
    const inside = checkPage([{ use: 'card', each: { $bind: 'data.people' }, as: 'person', key: { $bind: 'person.id' }, slots: { body: [name] } }], data);
    expect(inside).toEqual([]);
    expect(codes(checkPage([name], data))).toEqual(['IR301']);
  });

  test('event is in scope inside on args only', () => {
    const field = (bind: string): CompositionNode => ({
      use: 'text-field',
      props: { name: 'plan' },
      text: { label: word },
      on: { change: { action: 'session.choosePlan', args: { plan: { $bind: bind } } } },
    });
    expect(checkPage([field('event.value')])).toEqual([]);
    expect(codes(checkPage([field('event.nothing')]))).toEqual(['IR302']);
    expect(codes(checkPage([{ use: 'heading', text: { text: { $bind: 'event.value' } } }]))).toEqual(['IR301']);
  });
});

describe('IR141 a part boundary sits only at the root of a whole part (0051)', () => {
  const field: CompositionNode = { use: 'text-field', props: { name: 'email', field: 'email' }, text: { label: word } };
  const hint: CompositionNode = { use: 'field-hint', props: { for: 'email' }, text: { text: word } };

  test('a part around a whole tree of blocks is fine, with its field and what points at it inside', () => {
    expect(codes(checkPage([{ use: 'stack', part: true, slots: { items: [heading, field, hint] } }]))).toEqual([]);
  });

  test('a part inside a form, splitting it from the controls it sends, is refused with the fix', () => {
    const problems = checkPage([{ use: 'form', slots: { body: [{ use: 'stack', part: true, slots: { items: [field] } }] } }]);
    expect(codes(problems)).toEqual(['IR141']);
    expect(problems[0]?.message).toBe('"test-page" puts a part boundary inside "form", which owns what it holds. A shadow root there would split "form" from it: a screen reader, a label and the browser would no longer see them together.');
    expect(problems[0]?.where).toContain('.slots.body[0]');
    expect(problems[0]?.fix).toBe('Move "part": true up to a node that holds the whole "form", or take it off.');
  });

  test('a part inside a list or a table is refused', () => {
    expect(codes(checkPage([{ use: 'list', slots: { items: [{ use: 'text', part: true, text: { text: word } }] } }]))).toEqual(['IR141']);
    expect(codes(checkPage([{ use: 'table', slots: { cells: [{ use: 'text', part: true, text: { text: word } }] } }]))).toContain('IR141');
  });

  test('a field reference that crosses a part edge is refused, whichever side the part is on', () => {
    const outside = checkPage([hint, { use: 'stack', part: true, slots: { items: [field] } }]);
    expect(codes(outside)).toEqual(['IR141']);
    expect(outside[0]?.message).toBe('"test-page" points "field-hint" at the field "email" across the edge of a part. The two are drawn in two roots, so the browser cannot tie them together.');
    expect(outside[0]?.fix).toBe('Put "field-hint" and the field "email" inside the same part, or both outside it.');
    expect(codes(checkPage([field, { use: 'stack', part: true, slots: { items: [hint] } }]))).toEqual(['IR141']);
  });

  test('"part" takes only true', () => {
    const problems = checkPage([raw({ use: 'stack', part: 'yes', slots: { items: [heading] } })]);
    expect(codes(problems)).toEqual(['IR141']);
    expect(problems[0]?.fix).toBe('Write "part": true, or take it off.');
  });
});

describe('IR143 and IR304: a handle names a part, once in its composition, and a pointer finds it (0053)', () => {
  const select = (handle: unknown, field: unknown): CompositionNode => raw({ use: 'select', handle, props: { field, name: 'size' }, slots: { options: [] } });
  const label = (to: unknown): CompositionNode => ({ use: 'field-label', props: { for: to }, text: { text: word } });
  const pair = (): CompositionNode[] => [label({ $bind: 'handle.size' }), select('size', { $bind: 'handle.size' })];
  const plans = { content: { key: 'pricing', shape: { type: 'object', properties: { plans: { type: 'array', items: { type: 'object' } } } } } } as const;
  const repeated = (inside: readonly CompositionNode[]): CompositionNode => raw({ use: 'stack', each: { $bind: 'content.plans' }, as: 'plan', slots: { items: inside } });

  test('a handle and a label that points at it are fine, on a page and in a composition', () => {
    expect(codes(checkPage(pair()))).toEqual([]);
    expect(codes(checkWith(d => addComposite(d, { name: 'size-picker', level: 'block', composition: pair() })))).toEqual([]);
  });

  test('the same handle in two compositions is fine: each composition has its own', () => {
    const problems = checkWith(d => {
      addComposite(d, { name: 'size-picker', level: 'block', composition: pair() });
      addComposite(d, { name: 'size-caption', level: 'block', composition: [{ use: 'stack', slots: { items: [raw({ use: 'heading', handle: 'size', text: { text: word } })] } }] });
    });
    expect(codes(problems)).toEqual([]);
  });

  test('IR143 a handle used twice in one composition is refused, with the fix', () => {
    const problems = checkPage([...pair(), raw({ use: 'heading', handle: 'size', text: { text: word } })]);
    expect(codes(problems)).toEqual(['IR143']);
    expect(problems[0]?.message).toBe('"test-page" names two parts "size". A handle names one part of its composition, so a pointer at it finds one id.');
    expect(problems[0]?.where).toEndWith('.handle');
    expect(problems[0]?.fix).toBe('Give one of them another handle, such as "size-2", and point at each by its own name.');
  });

  test('IR143 a handle that is not a name, or sits on an outlet, is refused', () => {
    const bad = checkPage([raw({ use: 'heading', handle: 'Title Words', text: { text: word } })]);
    expect(codes(bad)).toEqual(['IR143']);
    expect(bad[0]?.fix).toBe('Write the handle in lowercase letters, digits and hyphens, starting with a letter, such as "title".');
    expect(codes(checkPage([raw({ use: 'heading', handle: 3, text: { text: word } })]))).toEqual(['IR143']);
    const outlet = checkWith(d => addComposite(d, { name: 'odd-frame', level: 'block', slots: ['body'], composition: [{ use: 'stack', slots: { items: [raw({ outlet: 'body', handle: 'body' })] } }] }));
    expect(codes(outlet)).toEqual(['IR143']);
    expect(outlet[0]?.fix).toBe('Put the handle on a placed block. An outlet draws what the page hands in, which is the page\'s own to name.');
  });

  test('IR304 a pointer at a handle the composition does not have is refused, with the handles it has', () => {
    const problems = checkPage([label({ $bind: 'handle.sise' }), select('size', { $bind: 'handle.size' })]);
    // The label now names no field, and the field has no label, so the field rules say so too.
    expect(codes(problems)).toEqual(['IR117', 'IR118', 'IR304']);
    const problem = problems.find(found => found.code === 'IR304');
    expect(problem?.message).toBe('"handle.sise" points at a part called "sise", but "test-page" has no part with that handle.');
    expect(problem?.fix).toBe('Use one of "handle.size", or put "handle": "sise" on the part it means.');
  });

  test('IR304 a composition that closes a drawer it does not hold is told to raise an event, and that passes', () => {
    const child = (ref: unknown) => ({ name: 'nav-list', level: 'block' as const, events: { chosen: {} }, text: { label: { shape: 'plain' as const, required: true } }, composition: [raw({ use: 'button', text: { label: { $bind: 'text.label' } }, on: { press: ref } })] });
    const refused = checkWith(d => addComposite(d, child({ close: 'menu' })));
    expect(refused.find(found => found.code === 'IR304')?.fix).toContain('raise an event of "nav-list" instead');
    const fine = checkWith(d => {
      addComposite(d, child({ raise: 'chosen' }));
      addPage(d, [raw({ use: 'drawer', handle: 'menu', text: { title: word, closelabel: word }, slots: { body: [raw({ use: 'nav-list', text: { label: word }, on: { chosen: { close: 'menu' } } })] } })]);
    });
    expect(codes(fine)).toEqual([]);
  });

  test('IR304 a handle in another composition is not reached, and a pointer must name one handle', () => {
    const problems = checkWith(d => {
      addComposite(d, { name: 'size-picker', level: 'block', composition: [select('size', 'size')] });
      addPage(d, [{ use: 'size-picker' }, label({ $bind: 'handle.size' })]);
    });
    expect(codes(problems)).toContain('IR304');
    expect(codes(checkPage([label({ $bind: 'handle' }), select('size', { $bind: 'handle.size' })]))).toContain('IR304');
    expect(codes(checkPage([label({ $bind: 'handle.size.id' }), select('size', { $bind: 'handle.size' })]))).toContain('IR304');
  });

  test('IR304 a pointer from outside an each at a part the each repeats is refused; from inside the same each it is fine', () => {
    expect(codes(checkPage([repeated(pair())], plans)).filter(code => code === 'IR304')).toEqual([]);
    const outside = checkPage([label({ $bind: 'handle.size' }), repeated([select('size', { $bind: 'handle.size' })])], plans);
    const problem = outside.find(found => found.code === 'IR304');
    expect(problem?.message).toBe('"handle.size" points at a part that "each" draws once per item, from outside that "each", so it cannot tell which one.');
    expect(problem?.fix).toBe('Point at "size" from inside the same "each", or take the handle off the repeated part.');
  });
});

describe('the section rhythm (#296)', () => {
  const spacer = (size: number): CompositionNode => ({ use: 'spacer', props: { size } });
  const words: CompositionNode = { use: 'text', text: { text: { $word: 'plans.choose' } } };
  const stack = (items: CompositionNode[], props: Record<string, unknown> = {}): CompositionNode[] => [{ use: 'stack', props, slots: { items } }];

  test('IR179 warns once for a run of spacers, and names where it starts', () => {
    const problems = checkPage(stack([words, spacer(5), spacer(3), spacer(2), words]));
    expect(codes(problems)).toEqual(['IR179']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.where).toContain('slots.items[1]');
    expect(problems[0]?.fix).toContain('sections look');
  });

  test('one spacer, or spacers apart, is not a run', () => {
    expect(checkPage(stack([words, spacer(5), words, spacer(5), words]))).toEqual([]);
  });

  test('the sections look takes its room from the brand, so a gap on the same use is refused (IR136)', () => {
    expect(checkPage(stack([words, words], { look: 'sections' }))).toEqual([]);
    expect(codes(checkPage(stack([words, words], { look: 'sections', gap: 4 })))).toEqual(['IR136']);
  });
});

describe('IR179: spacers that are never shown at the same width are not a run (0100)', () => {
  const spacer = (screens?: string): CompositionNode => ({ use: 'spacer', props: { size: 4 }, ...(screens === undefined ? {} : { screens }) }) as CompositionNode;

  test('one below lg and one from lg are fine; two that can both show are not', () => {
    expect(codes(checkPage([spacer('max-lg'), spacer('lg')]))).toEqual([]);
    expect(codes(checkPage([spacer('max-md'), spacer('lg')]))).toEqual([]);
    expect(codes(checkPage([spacer('max-lg'), spacer('md')]))).toEqual(['IR179']);
    expect(codes(checkPage([spacer(), spacer('lg')]))).toEqual(['IR179']);
  });
});
