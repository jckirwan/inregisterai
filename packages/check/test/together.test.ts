import { describe, expect, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addPage, checkWith, codes, entry } from './helpers.ts';

const DIV: CompositionNode = { use: 'divider' };
const on = (nodes: readonly CompositionNode[]): string[] => codes(checkWith(d => addPage(d, nodes)));

describe('settings that need another (IR136)', () => {
  test('columns refuses split and stick without proportions, and takes them with it', () => {
    expect(on([{ use: 'columns', props: { split: 'lg' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'columns', props: { stick: 'first' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'columns', props: { proportions: '1:2', split: 'lg', stick: 'first' }, slots: { items: [DIV, DIV] } }])).toEqual([]);
  });

  test('a list refuses a separator unless it is inline, and a bound kind is not held against it', () => {
    const separator = { separator: { $word: 'nav.pricing' } };
    expect(on([{ use: 'list', props: { kind: 'bare' }, text: separator, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'list', text: separator, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'list', props: { kind: 'inline' }, text: separator, slots: { items: [DIV] } }])).toEqual([]);
  });
});

describe('settings that fight (IR136)', () => {
  test('a row refuses spread with a growing item, but not with grow none', () => {
    const problems = checkWith(d => addPage(d, [{ use: 'row', props: { spread: 'center', grow: 'first' }, slots: { items: [DIV, DIV] } }]));
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toContain('both "spread" and "grow" as "first"');
    expect(on([{ use: 'row', props: { spread: 'center', grow: 'none', align: 'baseline' }, slots: { items: [DIV, DIV] } }])).toEqual([]);
  });

  test('a container refuses a frame step with max or with widen set to step, and takes it with widen fill', () => {
    expect(on([{ use: 'container', props: { frame: 'wide', max: 'lg' }, slots: { body: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'container', props: { frame: 'wide', widen: 'step' }, slots: { body: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'container', props: { frame: 'wide', widen: 'fill' }, slots: { body: [DIV] } }])).toEqual([]);
  });

  test('columns refuses proportions with min or a count of columns', () => {
    expect(on([{ use: 'columns', props: { proportions: '1:1', columns: '2' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
  });
});

describe('a node’s own settings (IR136)', () => {
  test('otherwise needs when, enterOn needs enter, and stagger needs each and enter', () => {
    expect(on([{ ...DIV, otherwise: [DIV] }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enterOn: 'view' }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enter: 'none', enterOn: 'view' }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enter: 'rise', stagger: 'regular' }])).toEqual(['IR136']);
    expect(on([{ use: 'divider', each: { $bind: 'content.features' }, as: 'one', stagger: 'regular' }])).toContain('IR136');
  });

  test('a stagger step the scale does not have is refused (IR105)', () => {
    expect(on([{ use: 'divider', each: { $bind: 'content.items' }, as: 'one', enter: 'rise', stagger: 'slow' }])).toContain('IR105');
  });

  test('what is drawn otherwise is checked like any other node', () => {
    // A typed-in word inside otherwise is found.
    expect(on([{ ...DIV, when: { $bind: 'state.atoms.sent' }, otherwise: [{ use: 'text', text: { text: 'Nothing yet' as never } }] }])).toContain('IR201');
  });
});

describe('the card’s own rules', () => {
  test('a rule that names a setting or word the card does not have is refused', () => {
    const problems = checkWith(d => {
      const card = entry(d, 'row') as { needs?: Record<string, string>; fights?: Record<string, string[]> };
      card.needs = { spread: 'nothing' };
      card.fights = { lean: ['grow'] };
    });
    const onCard = problems.filter(problem => problem.where.startsWith('blocks/row.json'));
    expect(codes(onCard)).toEqual(['IR136', 'IR136']);
    expect(onCard.map(problem => problem.message).join(' ')).toContain('"nothing"');
  });

  test('a rule written in the wrong shape is refused', () => {
    const problems = checkWith(d => {
      (entry(d, 'row') as { fights?: unknown }).fights = { spread: 'grow' };
    });
    expect(codes(problems)).toEqual(['IR136']);
  });
});

describe('a step per screen (0040)', () => {
  test('steps per screen are taken, smallest screen first', () => {
    expect(on([{ use: 'container', props: { paddinginline: '2 md:4 xl:6', paddingblock: 3 }, slots: { body: [DIV] } }])).toEqual([]);
    expect(on([{ use: 'columns', props: { gap: '2 lg:4' }, slots: { items: [DIV] } }])).toEqual([]);
  });

  test('a step the scale does not have, a size out of order or an unknown size is refused (IR105)', () => {
    expect(on([{ use: 'container', props: { paddinginline: '2 md:12' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
    expect(on([{ use: 'container', props: { paddinginline: '2 xl:4 md:6' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
    expect(on([{ use: 'container', props: { paddinginline: '2 tablet:4' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
  });

  test('a typed-in length per screen is refused as a typed-in look (IR125)', () => {
    const problems = checkWith(d => addPage(d, [{ use: 'container', props: { paddinginline: '32px lg:48px' }, slots: { body: [DIV] } }]));
    expect(codes(problems)).toEqual(['IR125']);
    expect(problems[0]?.fix).toContain('"5 lg:6"');
  });

  test('a setting a card does not take per screen still takes one step only', () => {
    expect(on([{ use: 'stack', props: { gap: '2 lg:4' }, slots: { items: [DIV] } }])).toEqual(['IR125']);
  });
});
