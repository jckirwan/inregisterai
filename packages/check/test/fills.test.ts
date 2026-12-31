import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { checkButtonFills } from '../src/button-floors.ts';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const node = (use: string, props: Record<string, unknown>, items?: unknown[]): CompositionNode =>
  ({ use, props, ...(items === undefined ? {} : { slots: { [use === 'card' ? 'body' : 'items']: items } }) }) as unknown as CompositionNode;
const word = { $word: 'plans.choose' } as const;

/** The sample with one composition, and a quiet fill that lets whatever is behind it show. */
const withNodes = (composition: unknown[]) => (d: Mutable<Definition>): void => {
  delete (d as { sides?: unknown }).sides;
  Object.assign(d.brands['a'] ?? {}, { '--button-quiet-surface': 'transparent', '--button-quiet-hover-surface': 'transparent' });
  (d.entries as Record<string, unknown>)['fills'] = { name: 'fills', kind: 'composition', level: 'block', file: 'compositions/fills.json', purpose: 'x', props: {}, slots: [], composition };
};
const quiet = (props: Record<string, unknown> = {}) => ({ use: 'button', props: { emphasis: 'quiet', ...props }, text: { label: 'Go' } });
const buttonProblems = (composition: unknown[]) => checkButtonFills(definitionWith(composition)).filter(one => one.code === 'IR528');
function definitionWith(composition: unknown[]): Definition {
  const d = structuredClone(SAMPLE) as Mutable<Definition>;
  withNodes(composition)(d);
  return d as Definition;
}

describe('fills and washes (0207)', () => {
  test('a data colour on a symbol or a line is held as a shape', () => {
    expect(codes(checkPage([node('icon', { name: 'check', icontone: 'data-3' }), node('divider', { tone: 'data-3' })]))).not.toContain('IR513');
  });

  test('the faint wash holds the muted words on it, only where it is asked for', () => {
    const set = { '--wash-faint': 'var(--color-muted)' };
    const problems = checkWith(d => void Object.assign(d.brands['a'] ?? {}, set));
    expect(problems.some(one => one.message.includes('--wash-faint'))).toBe(true);
    expect(codes(checkPage([node('stack', { wash: 'faint' }, [])]))).toEqual([]);
  });

  test('a fill takes no wash, on a stack or a card', () => {
    for (const use of ['stack', 'card']) expect(codes(checkPage([node(use, { fill: 'data-1', wash: 'muted' }, [])]))).toContain('IR136');
    for (const use of ['stack', 'card']) expect(codes(checkPage([node(use, { fill: 'data-1' }, [])]))).toEqual([]);
  });

  test('IR528: a see-through button in a box filled with data is read on the fill', () => {
    const problems = buttonProblems([node('stack', { fill: 'data-1' }, [quiet()])]);
    expect(problems[0]?.message).toContain('"fill": "data-1"');
  });

  test('a clear button takes the area words, so its own fill is not measured there', () => {
    expect(buttonProblems([node('stack', { wash: 'action' }, [quiet({ wash: 'clear' })])])).toEqual([]);
  });

  test('a match that picks a pale wash is not measured as a dark one', () => {
    const wash = { $bind: 'props.kind', via: 'match', args: { is: 'ok', then: 'success', else: 'warning' } };
    expect(buttonProblems([node('stack', { wash }, [quiet()])])).toEqual([]);
  });

  test('each solid wash is drawn and passes with the sample brands', () => {
    for (const wash of ['success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid']) expect(codes(checkPage([node('stack', { wash }, [])]))).toEqual([]);
    expect(codes(checkPage([node('card', { toneedge: 'around' }, [])]))).toContain('IR136');
  });

  test('the frame settings of an icon need the frame, and a field look needs a field button', () => {
    expect(codes(checkPage([node('icon', { name: 'check', round: 'none' })]))).toContain('IR136');
    const button = { use: 'button', props: { look: 'filled' }, text: { label: word } } as unknown as CompositionNode;
    expect(codes(checkPage([button]))).toContain('IR136');
  });
});
