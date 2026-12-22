import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Problem } from '../src/index.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const days = (month: unknown): CompositionNode => ({ use: 'day-grid', props: { month } }) as CompositionNode;

describe('IR181: a setting a person changes by using the block is bound to a value something can set (0086)', () => {
  test('typed in, or read from content, it is refused, and the fix leads to the block that has the buttons', () => {
    for (const month of ['2026-12', '', { $bind: 'content.samples.month' }]) expect(codes(checkPage([days(month)]))).toContain('IR181');
    expect(checkPage([days('2026-12')]).find(one => one.code === 'IR181')?.fix).toContain('find');
  });

  const press = (on: unknown): CompositionNode => ({ use: 'button', text: { label: { $text: 'nav.home' } }, on: { press: on } }) as unknown as CompositionNode;
  const show = press({ action: 'atoms.showMonth', args: { month: '2026-06' } });
  const refused = (problems: Problem[]): string[] => problems.filter(one => one.code === 'IR181').map(one => one.where.split(':')[0]!);

  test('bound to state, it passes when the page runs an action that sets it, and is refused when none does', () => {
    const month = days({ $bind: 'state.atoms.month' });
    expect(codes(checkPage([month, show]))).not.toContain('IR181');
    expect(codes(checkPage([month]))).toContain('IR181');
    expect(codes(checkPage([month, press({ action: 'atoms.send' })]))).toContain('IR181');
  });

  /** A block of its own that holds the days, its month kept in a local value. */
  const block = (...others: CompositionNode[]): Problem[] =>
    checkWith(definition => addComposite(definition, { name: 'own-days', level: 'block', local: { month: { shape: { type: 'string' }, start: '', purpose: 'The month shown.' }, other: { shape: { type: 'string' }, start: '', purpose: 'Another.' } }, composition: [{ use: 'stack', slots: { children: [days({ $bind: 'local.month' }), ...others] } }] } as never));

  test('bound to a local value, it passes when the block sets it, and is refused when nothing does', () => {
    expect(refused(block(press({ set: { 'local.month': '2026-06' } })))).toEqual([]);
    expect(refused(block())).toEqual(['compositions/own-days.json']);
    expect(refused(block(press({ set: { 'local.other': '2026-06' } })))).toEqual(['compositions/own-days.json']);
  });

  test('taken from the page as a setting, the page that gives it is held to the rule, through any number of blocks', () => {
    const through = (month: unknown, ...others: CompositionNode[]): string[] =>
      refused(
        checkWith(definition => {
          const holds = (name: string, use: string): void => addComposite(definition, { name, level: 'block', props: { type: 'object', properties: { month: { type: 'string' } } }, composition: [{ use, props: { month: { $bind: 'props.month' } } }] } as never);
          holds('inner-days', 'day-grid');
          holds('outer-days', 'inner-days');
          addPage(definition, [{ use: 'outer-days', props: { month } } as CompositionNode, ...others]);
        }),
      );
    expect(through('2026-12')).toEqual(['pages/test.json']);
    expect(through({ $bind: 'state.atoms.month' })).toEqual(['pages/test.json']);
    expect(through({ $bind: 'state.atoms.month' }, show)).toEqual([]);
  });
});
