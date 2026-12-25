import { describe, expect, test } from 'bun:test';
import { expandNode, expandSchema, parseScreenSteps, shortenNode, shortenSchema, validate } from '../src/index.ts';
import type { CardIndex, CompositionNode, Schema } from '../src/index.ts';

const SPACE = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

describe('a step per screen (0040)', () => {
  test('reads a step for the smallest screen, then a step at each screen size, smallest first', () => {
    expect(parseScreenSteps('5 lg:6', SPACE)).toEqual({ value: { base: '5', steps: [{ size: 'lg', step: '6' }] } });
    expect(parseScreenSteps('2 sm:3 2xl:8', SPACE)).toEqual({ value: { base: '2', steps: [{ size: 'sm', step: '3' }, { size: '2xl', step: '8' }] } });
    expect(parseScreenSteps(4, SPACE)).toEqual({ value: { base: '4', steps: [] } });
  });

  test('refuses a step the scale does not have, a size it does not know, and sizes out of order, in plain words', () => {
    expect(parseScreenSteps('5 lg:9', SPACE)).toEqual({ problem: '"lg:9" names "9", which is not one of 0, 1, 2, 3, 4, 5, 6, 7, 8' });
    expect(parseScreenSteps('12 lg:4', SPACE)).toHaveProperty('problem');
    expect(parseScreenSteps('5 tablet:4', SPACE)).toHaveProperty('problem');
    expect(parseScreenSteps('5 xl:4 md:6', SPACE)).toEqual({ problem: '"md:6" is out of order or given twice. Write the sizes smallest first' });
    expect(parseScreenSteps('5 @md:6', SPACE)).toHaveProperty('problem');
  });

  test('a shape written "scale:space per screen" takes the step per screen, and turns back the same', () => {
    const shape = expandSchema('scale:space per screen');
    expect(shape).toEqual({ scale: 'space', responsive: true });
    expect(shortenSchema(shape)).toBe('scale:space per screen');
    expect(shortenSchema(expandSchema('scale:space'))).toBe('scale:space');
    const steps: Schema = { ...shape, enum: [...SPACE] };
    expect(validate('5 lg:6', steps)).toEqual([]);
    expect(validate(4, steps)).toEqual([]);
    expect(validate('5 lg:12', steps)[0]).toContain('"lg:12" names "12"');
    // A setting that does not take a step per screen takes one step only.
    expect(validate('5 lg:6', { scale: 'space', enum: [...SPACE] })).toHaveLength(1);
  });
});

describe('a node’s otherwise, enterOn and stagger (0040)', () => {
  const CARDS: CardIndex = {
    text: { text: { text: { shape: 'plain', required: true } } },
    stack: { slots: ['items'] },
  };

  test('are read from the shorthand and written back the same', () => {
    const short = {
      stack: [
        { text: { text: '@item.name', each: '@content.items as item', enter: 'rise', enterOn: 'view', stagger: 'regular' } },
        { text: { text: '@content.sent', when: '@state.sent', otherwise: [{ text: { text: '@content.notSent' } }] } },
      ],
    };
    const long = expandNode(short, CARDS);
    const [first, second] = long.slots?.['items'] ?? [];
    expect(first).toMatchObject({ enter: 'rise', enterOn: 'view', stagger: 'regular', each: { $bind: 'content.items' }, as: 'item' });
    expect(second?.otherwise).toEqual([{ use: 'text', text: { text: { $bind: 'content.notSent' } } }]);
    expect(shortenNode(long, CARDS)).toEqual(short);
  });

  test('otherwise in the long form has its own blocks turned too', () => {
    const long = expandNode({ use: 'text', when: { $bind: 'state.sent' }, otherwise: [{ text: { text: '@content.notSent' } }] }, CARDS) as CompositionNode;
    expect(long.otherwise).toEqual([{ use: 'text', text: { text: { $bind: 'content.notSent' } } }]);
  });

  test('an enterOn that is not draw or view is said', () => {
    const problems: string[] = [];
    expandNode({ text: { text: '@x', enterOn: 'scroll' } }, CARDS, problems);
    expect(problems).toEqual(['composition.text: "enterOn" is one of draw, view']);
  });
});

describe('a place per screen (0102)', () => {
  const shape = expandSchema('start | center per screen');

  test('a list written "per screen" takes one value per screen, and turns back the same', () => {
    expect(shape).toEqual({ enum: ['start', 'center'], responsive: true });
    expect(shortenSchema(shape)).toBe('start | center per screen');
    expect(validate('center lg:start', shape)).toEqual([]);
    expect(validate('center', shape)).toEqual([]);
  });

  test('anything off the list is refused in plain words', () => {
    expect(validate('center lg:middle', shape).join()).toContain('must be one of "start", "center", or one and then one at each screen size such as "center lg:start"');
    expect(validate('middle', shape).join()).toContain('must be one of "start", "center"');
  });
});
