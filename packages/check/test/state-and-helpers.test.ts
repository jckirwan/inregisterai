import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Action, CompositionNode, Definition, Helper } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import { SAMPLE, addComposite, checkPage, checkWith, codes, entry, nodeAt, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function action(d: Mutable<Definition>, name: string): Mutable<Action> {
  const found = d.contract.actions[name];
  if (found === undefined) throw new Error(`no action ${name}`);
  return found;
}

function helper(d: Mutable<Definition>, name: string): Mutable<Helper> {
  const found = d.helpers[name];
  if (found === undefined) throw new Error(`no helper ${name}`);
  return found;
}

/** What the check says when "session.choosePlan" sets this. */
function withSets(sets: Record<string, unknown>, change: (chosen: Mutable<Action>) => void = () => undefined) {
  return checkWith(d => {
    const chosen = action(d, 'session.choosePlan');
    chosen.sets = sets;
    change(chosen);
  });
}

describe('an action written in the shorthand (#137)', () => {
  const owner = (sets: Record<string, unknown>) => ({
    owners: {
      session: {
        purpose: 'What this visitor has chosen so far.',
        slices: { session: { purpose: 'x', shape: { chosenPlan: 'string' }, initial: { chosenPlan: '' }, keep: 'tab' } },
        actions: { 'session.choosePlan': { purpose: 'x', takes: { plan: 'string' }, sets } },
      },
    },
  });

  test('"@args.plan" in sets is a bind, and passes', () => {
    expect(check(applyOverlay(SAMPLE, owner({ 'session.chosenPlan': '@args.plan' }) as never, 'overlay.json'))).toEqual([]);
  });

  test('a bind that leads nowhere is refused, never stored as text', () => {
    const problems = check(applyOverlay(SAMPLE, owner({ 'session.chosenPlan': '@arg.plan' }) as never, 'overlay.json'));
    expect(codes(problems)).toEqual(['IR609']);
    expect(problems[0]?.fix).toContain('"args."');
  });

  test('text that starts with @ is written "\\\\@", and is stored as it is', () => {
    expect(check(applyOverlay(SAMPLE, owner({ 'session.chosenPlan': '\\@home' }) as never, 'overlay.json'))).toEqual([]);
  });
});

describe('an action says which shared state it sets', () => {
  test('the sample action is good, and so are a literal and a result from a call', () => {
    expect(withSets({ 'session.chosenPlan': { $bind: 'args.plan' } })).toEqual([]);
    expect(withSets({ 'session.chosenPlan': '' })).toEqual([]);
    expect(withSets({ session: { chosenPlan: 'pro' } })).toEqual([]);
    const fromResult = checkWith(d => {
      const returns = d.contract.calls['signup.start']?.returns;
      if (returns?.properties !== undefined) returns.properties['plan'] = { type: 'string' };
      const backend = d.contract.backend.paths['/v2/signups']?.['post']?.returns;
      if (backend?.properties !== undefined) backend.properties['plan'] = { type: 'string' };
      const chosen = action(d, 'session.choosePlan');
      chosen.call = 'signup.start';
      chosen.sets = { 'session.chosenPlan': { $bind: 'result.plan' } };
    });
    expect(fromResult).toEqual([]);
  });

  test('IR608 the state does not exist', () => {
    const problems = withSets({ 'sesion.chosenPlan': { $bind: 'args.plan' } });
    expect(codes(problems)).toEqual(['IR608']);
    expect(problems[0]?.fix).toContain('"session"');
  });

  test('IR608 the path is not in the shape of the state', () => {
    const problems = withSets({ 'session.plan': { $bind: 'args.plan' } });
    expect(codes(problems)).toEqual(['IR608']);
    expect(problems[0]?.fix).toContain('"chosenPlan"');
  });

  test('IR609 a bound arg is not in what the action takes', () => {
    expect(codes(withSets({ 'session.chosenPlan': { $bind: 'args.planId' } }))).toEqual(['IR609']);
    const takesNothing = withSets({ 'session.chosenPlan': { $bind: 'args.plan' } }, chosen => {
      delete chosen.takes;
    });
    expect(codes(takesNothing)).toContain('IR609');
  });

  test('IR609 a bound result needs a call, and must be in what the call returns', () => {
    const noCall = withSets({ 'session.chosenPlan': { $bind: 'result.plan' } });
    expect(codes(noCall)).toEqual(['IR609']);
    expect(noCall[0]?.message).toContain('makes no call');
    const notReturned = checkWith(d => {
      const chosen = action(d, 'session.choosePlan');
      chosen.call = 'signup.start';
      chosen.sets = { 'session.chosenPlan': { $bind: 'result.plan' } };
    });
    expect(codes(notReturned)).toEqual(['IR609']);
    expect(notReturned[0]?.message).toContain('"signup.start"');
  });

  test('IR609 a bind in sets starts with args or result, and takes no helper', () => {
    expect(codes(withSets({ 'session.chosenPlan': { $bind: 'props.plan' } }))).toEqual(['IR609']);
    expect(codes(withSets({ 'session.chosenPlan': { $bind: 'args.plan', via: 'equals', args: { to: 'pro' } } }))).toEqual(['IR609']);
  });

  test('IR610 the value does not fit the state, bound or literal', () => {
    expect(codes(withSets({ 'session.chosenPlan': 4 }))).toEqual(['IR610']);
    const bound = withSets({ 'session.chosenPlan': { $bind: 'args.plan' } }, chosen => {
      chosen.takes = { type: 'object', properties: { plan: { type: 'number' } }, required: ['plan'] };
    });
    expect(codes(bound)).toContain('IR610');
  });
});

describe('a page reads where each of its calls is (#147)', () => {
  const data = { data: { people: { call: 'team.list' } } };
  const busy: CompositionNode = { use: 'busy', text: { label: { $word: 'team.invite.button' } }, when: { $bind: 'status.people', via: 'equals', args: { to: 'pending' } } };

  test('"status.<name>" is pending, ready or error, for each name the page lists in data', () => {
    expect(checkPage([busy], data)).toEqual([]);
    expect(checkPage([{ use: 'text', text: { text: { $bind: 'status.people' } } }], data)).toEqual([]);
  });

  test('IR302 a name the page does not list, or a path inside a status', () => {
    const unknown = checkPage([{ use: 'text', text: { text: { $bind: 'status.shows' } } }], data);
    expect(codes(unknown)).toEqual(['IR302']);
    expect(unknown[0]?.fix).toContain('"status.people"');
    expect(codes(checkPage([{ use: 'text', text: { text: { $bind: 'status.people.done' } } }], data))).toEqual(['IR302']);
  });

  test('a composite may not read it: only a page has calls', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'pricing-table'), 'body', 0, 'items', 2, 'items', 0).props = { plan: { $bind: 'plan' }, picked: { $bind: 'status.people' } };
    });
    expect(codes(problems)).toEqual(['IR301']);
  });
});

describe('a page reads shared state', () => {
  const chosen = { $bind: 'state.session.chosenPlan' } as const;
  const shown = (bind: string): CompositionNode => ({ use: 'text', text: { text: { $bind: bind } } });

  test('a page may bind to shared state', () => {
    expect(checkPage([shown(chosen.$bind)])).toEqual([]);
  });

  test('IR303 a composite may not, and the fix says to take a prop', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'pricing-table'), 'body', 0, 'items', 2, 'items', 0).props = { plan: { $bind: 'plan' }, picked: { $bind: 'plan.id', via: 'equals', args: { to: chosen } } };
    });
    expect(codes(problems)).toEqual(['IR303']);
    expect(problems[0]?.message).toBe('"pricing-table" reads shared state with "state.session.chosenPlan", but it is not a page. Only a page may read shared state.');
    expect(problems[0]?.fix).toContain('"props."');
    expect(problems[0]?.fix).toContain('let the page pass');
  });

  test('IR302 the state or the path does not exist', () => {
    const noSlice = checkPage([shown('state.basket.items')]);
    expect(codes(noSlice)).toEqual(['IR302']);
    expect(noSlice[0]?.fix).toContain('"state.session"');
    expect(codes(checkPage([shown('state.session.plan')]))).toEqual(['IR302']);
    expect(codes(checkPage([shown('state')]))).toEqual(['IR302']);
  });

  test('IR105 the state does not fit the setting it feeds', () => {
    const problems = checkWith(d => {
      const session = d.contract.state['session'];
      if (session?.shape.properties !== undefined) session.shape.properties['chosenPlan'] = { type: 'number' };
      if (session !== undefined) session.initial = { chosenPlan: 0 };
      delete action(d, 'session.choosePlan').sets;
    });
    // Three pages feed this state to "pricing-table": the how-it-works page, the pricing page, and the landing page (three times).
    expect(codes(problems)).toEqual(['IR105', 'IR105', 'IR105', 'IR105', 'IR105']);
    expect(problems.map(problem => problem.where)).toContain('pages/pricing.json: composition[0].slots.main[0].props.chosenPlan');
  });
});

describe('named helpers', () => {
  const card = (picked: unknown): CompositionNode => ({ use: 'card', props: { picked } });
  const viaEquals = (args?: Record<string, unknown>) => ({ $bind: 'state.session.chosenPlan', via: 'equals', ...(args === undefined ? {} : { args }) });

  test('a bind may pass through a helper that exists', () => {
    expect(checkPage([card(viaEquals({ to: 'pro' }))])).toEqual([]);
    expect(checkPage([card(viaEquals({ to: { $bind: 'state.session.chosenPlan' } }))])).toEqual([]);
  });

  test('IR310 via names a helper that does not exist, with the closest name', () => {
    const problems = checkPage([card({ $bind: 'state.session.chosenPlan', via: 'equal', args: { to: 'pro' } })]);
    expect(codes(problems)).toEqual(['IR310']);
    expect(problems[0]?.fix).toContain('"equals"');
  });

  test('IR311 the args do not fit what the helper takes', () => {
    expect(codes(checkPage([card(viaEquals())]))).toEqual(['IR311']);
    expect(codes(checkPage([card(viaEquals({ to: 'pro', strict: true }))]))).toEqual(['IR311']);
    const literal = checkWith(d => {
      helper(d, 'equals').takes = { type: 'object', properties: { to: { type: 'string' } }, required: ['to'] };
      nodeAt(entry(d, 'plan-card')).props = { picked: { $bind: 'props.plan.id', via: 'equals', args: { to: 4 } } };
    });
    // Another card of the sample compares with a number too, so only the one written here counts.
    expect(codes(literal.filter(problem => problem.code === 'IR311' && problem.where.includes('plan-card')))).toEqual(['IR311']);
    const bound = checkWith(d => {
      helper(d, 'equals').takes = { type: 'object', properties: { to: { type: 'string' } }, required: ['to'] };
      nodeAt(entry(d, 'plan-card')).props = { picked: { $bind: 'props.plan.id', via: 'equals', args: { to: { $bind: 'props.plan.features' } } } };
    });
    expect(codes(bound.filter(problem => problem.code === 'IR311' && problem.where.includes('plan-card')))).toEqual(['IR311']);
  });

  test('IR311 args with no helper to hand them to', () => {
    expect(codes(checkPage([{ use: 'text', text: { text: { $bind: 'state.session.chosenPlan', args: { to: 'pro' } } } }]))).toEqual(['IR311']);
  });

  test('IR302 a bind inside the args is checked too', () => {
    expect(codes(checkPage([card(viaEquals({ to: { $bind: 'state.session.plan' } }))]))).toEqual(['IR302']);
  });

  test('what the helper returns is what the bind gives: IR105 for a setting, IR207 for text', () => {
    const setting = checkPage([{ use: 'heading', props: { rank: viaEquals({ to: 'pro' }) }, text: { text: { $word: 'plans.choose' } } }]);
    expect(codes(setting)).toEqual(['IR105']);
    expect(setting[0]?.message).toContain('the helper "equals"');
    const text = checkPage([{ use: 'text', text: { text: viaEquals({ to: 'pro' }) } }]);
    expect(codes(text)).toEqual(['IR207']);
  });

  test('a helper may sit on when', () => {
    const problems = checkPage([{ use: 'text', when: viaEquals({ to: 'pro' }), text: { text: { $word: 'plans.choose' } } }]);
    expect(problems).toEqual([]);
  });

  test('IR312 a helper with no worked cases', () => {
    const problems = checkWith(d => {
      helper(d, 'equals').cases = [];
    });
    // The card is also no longer the product's own (IR319), which a change to any shipped card is.
    expect(codes(problems)).toEqual(['IR312', 'IR319']);
    expect(problems[0]?.where).toBe('helpers.json: equals');
  });

  test('IR313 a worked case that does not fit the helper', () => {
    const problems = checkWith(d => {
      helper(d, 'equals').cases.push({ value: 'a', args: { to: 'a' }, gives: 'yes' }, { value: 'a', gives: true });
    });
    expect(codes(problems)).toEqual(['IR313', 'IR313', 'IR319']);
  });

  test('a composite takes the chosen value as a prop, as the sample does', () => {
    const problems = checkWith(d =>
      addComposite(d, {
        name: 'choice-frame',
        level: 'block',
        props: { type: 'object', properties: { id: { type: 'string' }, chosen: { type: 'string' } }, required: ['id'] },
        slots: ['body'],
        composition: [{ use: 'card', props: { picked: { $bind: 'props.id', via: 'equals', args: { to: { $bind: 'props.chosen' } } } }, slots: { body: [{ outlet: 'body' }] } }],
      }),
    );
    expect(problems).toEqual([]);
  });
});
