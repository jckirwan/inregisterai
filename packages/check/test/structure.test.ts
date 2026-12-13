import { describe, expect, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { check } from '../src/index.ts';
import { SAMPLE, addComposite, checkPage, checkWith, codes, entry, nodeAt } from './helpers.ts';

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
    expect(codes(checkPage([raw({ use: 'heading', outlet: 'main' })]))).toEqual(['IR102']);
  });

  test('IR103 an entry may only use entries at a lower level', () => {
    const problems = checkWith(d => {
      entry(d, 'person-row').level = 'organism';
    });
    expect(codes(problems)).toEqual(['IR103']);
    expect(problems[0]?.message).toContain('"team-list" is an organism and uses "person-row", which is an organism');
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
    const problems = checkWith(d => addComposite(d, { name: 'frame', level: 'template', composition: [{ use: 'card', slots: { body: [{ outlet: 'side' }] } }] }));
    expect(codes(problems)).toEqual(['IR108']);
  });

  test('IR109 an event the block does not raise', () => {
    expect(codes(checkPage([{ ...heading, on: { press: { action: 'session.choosePlan', args: { plan: 'pro' } } } }]))).toEqual(['IR109']);
  });

  test('IR110 an action that does not exist', () => {
    expect(codes(checkPage([{ use: 'button', text: { label: word }, on: { press: { action: 'plans.buy' } } }]))).toEqual(['IR110']);
  });

  test('IR111 each must bind to a list and needs as', () => {
    const data = { data: { plans: { call: 'plans.list' } } };
    expect(codes(checkPage([{ ...heading, each: { $bind: 'data.plans' } }], data))).toEqual(['IR111']);
    expect(codes(checkPage([raw({ ...heading, each: 'plans', as: 'plan' })], data))).toEqual(['IR111']);
    const notList = checkWith(d => {
      nodeAt(entry(d, 'plan-card'), 'body', 0, 'items', 1).each = { $bind: 'props.plan.name' };
    });
    expect(codes(notList)).toContain('IR111');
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
    const inside = checkPage([{ use: 'card', each: { $bind: 'data.people' }, as: 'person', slots: { body: [name] } }], data);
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

  test('a part inside a list or tabs is refused', () => {
    expect(codes(checkPage([{ use: 'list', slots: { items: [{ use: 'text', part: true, text: { text: word } }] } }]))).toEqual(['IR141']);
    expect(codes(checkPage([{ use: 'tabs', slots: { items: [{ use: 'text', part: true, text: { text: word } }] } }]))).toContain('IR141');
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
