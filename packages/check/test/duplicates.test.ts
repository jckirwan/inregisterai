import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { NEAR_MATCH } from '../src/index.ts';
import { SAMPLE, addComposite, addPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const title = { $bind: 'content.title' } as const;
const choose = { $word: 'plans.choose' } as const;
const pageExtras = {
  content: {
    key: 'pricing',
    shape: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        intro: { type: 'string' },
        faq: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, summary: { type: 'string' }, body: { type: 'string' } } } },
      },
    },
  },
  data: { plans: { call: 'plans.list' } },
} as const;

/** The plan cards as a page would rebuild them: the chosen plan read straight from shared state. */
function planCardsWith(picked: unknown): CompositionNode {
  return {
    use: 'columns',
    slots: { items: [{ use: 'plan-card', each: { $bind: 'data.plans' }, as: 'plan', key: { $bind: 'plan.id' }, props: { plan: { $bind: 'plan' }, picked }, text: { chooseLabel: choose } }] },
  };
}
const planCards = planCardsWith({ $bind: 'plan.id', via: 'equals', args: { to: { $bind: 'state.session.chosenPlan' } } });
const headline: CompositionNode = { use: 'heading', props: { rank: 3 }, text: { text: title } };
const intro: CompositionNode = { use: 'text', props: { tone: 'text' }, text: { text: { $bind: 'content.intro' } } };

/** The pricing table, rebuilt by hand inside a page, with different values and binding paths. */
function rebuilt(items: readonly CompositionNode[]): CompositionNode {
  return { use: 'card', slots: { body: [{ use: 'stack', slots: { items } }] } };
}

function withRebuiltPage(items: readonly CompositionNode[], distinctFrom?: { name: string; reason: string }) {
  return checkWith(d => addPage(d, [rebuilt(items)], distinctFrom === undefined ? pageExtras : { ...pageExtras, distinctFrom: [distinctFrom] }));
}

function copyOf(d: Mutable<Definition>, name: string): CompositionNode[] {
  return structuredClone(entry(d, name).composition ?? []) as CompositionNode[];
}

describe('duplicates', () => {
  test('the threshold is what the comment says', () => {
    expect(NEAR_MATCH).toBe(0.75);
  });

  test('IR401 a page rebuilds an existing composite exactly, ignoring values and binding paths', () => {
    const problems = withRebuiltPage([headline, intro, planCards]);
    expect(codes(problems)).toEqual(['IR401']);
    expect(problems[0]?.fix).toContain('Use "pricing-table" here.');
    expect(problems[0]?.where).toBe('pages/test.json: composition[0].slots.main[0]');
  });

  test('a helper on a bind does not change how alike two arrangements are', () => {
    // The same setting given three ways: through a helper, as a plain bind, and as a literal. All three are the same arrangement.
    for (const picked of [{ $bind: 'plan.id', via: 'equals', args: { to: 'pro' } }, { $bind: 'plan.popular' }, false]) {
      const problems = withRebuiltPage([headline, intro, planCardsWith(picked)]);
      expect(codes(problems).filter(code => code.startsWith('IR4'))).toEqual(['IR401']);
    }
  });

  test('IR401 an exact copy is an error even with distinctFrom', () => {
    const problems = withRebuiltPage([headline, intro, planCards], { name: 'pricing-table', reason: 'It is for signed-in people.' });
    expect(codes(problems)).toEqual(['IR401']);
  });

  test('IR402 a page rebuilds an existing composite nearly', () => {
    const problems = withRebuiltPage([headline, planCards]);
    expect(codes(problems)).toEqual(['IR402']);
    expect(problems[0]?.message).toContain('"pricing-table"');
    expect(problems[0]?.message).toContain('83% alike');
  });

  test('IR402 is not raised when the card says why it is distinct', () => {
    expect(withRebuiltPage([headline, planCards], { name: 'pricing-table', reason: 'Signed-in people see no intro line.' })).toEqual([]);
  });

  test('IR402 is still raised when the reason is empty or names another composite', () => {
    expect(codes(withRebuiltPage([headline, planCards], { name: 'pricing-table', reason: ' ' }))).toEqual(['IR402']);
    expect(codes(withRebuiltPage([headline, planCards], { name: 'team-list', reason: 'Not the same.' }))).toEqual(['IR402']);
  });

  test('a page that arranges things differently is left alone', () => {
    expect(withRebuiltPage([headline, intro])).toEqual([]);
  });

  test('IR401 a composite rebuilds a smaller composite inside itself', () => {
    const problems = checkWith(d => {
      const form = copyOf(d, 'signup-form');
      addComposite(d, {
        name: 'trial-panel',
        level: 'organism',
        text: entry(d, 'signup-form').text ?? {},
        composition: [{ use: 'card', props: { emphasis: 'picked' }, slots: { body: form } }],
      });
    });
    expect(codes(problems)).toEqual(['IR401']);
    expect(problems[0]?.message).toContain('"trial-panel"');
    expect(problems[0]?.message).toContain('"signup-form"');
  });

  test('IR403 two composites whose bodies match exactly are reported once', () => {
    const problems = checkWith(d => {
      const form = entry(d, 'signup-form');
      addComposite(d, { name: 'trial-form', level: 'molecule', text: form.text ?? {}, composition: copyOf(d, 'signup-form') });
    });
    expect(codes(problems)).toEqual(['IR403']);
    expect(problems[0]?.where).toBe('compositions/signup-form.json and compositions/trial-form.json');
  });

  test('IR403 two composites whose bodies nearly match, unless one says why it is distinct', () => {
    const addNear = (d: Mutable<Definition>, distinct: boolean): void => {
      const form = entry(d, 'signup-form');
      const body = copyOf(d, 'signup-form');
      // The sign-up form is a form that holds one stack of fields. The near copy drops the first field.
      const items = body[0]?.slots?.['body']?.[0]?.slots?.['items'] ?? [];
      const shorter: CompositionNode[] = [
        { use: 'form', on: { submit: { action: 'signup.start' } }, slots: { body: [{ use: 'stack', props: { gap: 2 }, slots: { items: items.slice(1) } }] } },
      ];
      addComposite(d, {
        name: 'short-signup-form',
        level: 'molecule',
        text: form.text ?? {},
        composition: shorter,
        ...(distinct ? { distinctFrom: [{ name: 'signup-form', reason: 'It does not ask for a name.' }] } : {}),
      });
    };
    expect(codes(checkWith(d => addNear(d, false)))).toEqual(['IR403']);
    expect(checkWith(d => addNear(d, true))).toEqual([]);
  });

  test('tiny trees are ignored', () => {
    // Two composites with the same two nodes. Two is under MIN_NODES, so they are not compared.
    const frame = (name: string): Parameters<typeof addComposite>[1] => ({ name, level: 'molecule', slots: ['body'], composition: [{ use: 'card', slots: { body: [{ outlet: 'body' }] } }] });
    const problems = checkWith(d => {
      addComposite(d, frame('frame-one'));
      addComposite(d, frame('frame-two'));
    });
    expect(problems).toEqual([]);
  });

  test('the sample has composites that share a card, a heading and a line of text, and none is flagged', () => {
    expect(codes(checkWith(() => undefined))).toEqual([]);
    expect(Object.keys(SAMPLE.entries)).toContain('signup-panel');
  });
});
