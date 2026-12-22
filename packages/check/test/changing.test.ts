import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const days = (month: unknown): CompositionNode => ({ use: 'day-grid', props: { month } }) as CompositionNode;

describe('IR181: a setting a person changes by using the block is bound to a value something can set (0086)', () => {
  test('typed in, or read from content, it is refused, and the fix leads to the block that has the buttons', () => {
    for (const month of ['2026-12', '', { $bind: 'content.samples.month' }]) expect(codes(checkPage([days(month)]))).toContain('IR181');
    expect(checkPage([days('2026-12')]).find(one => one.code === 'IR181')?.fix).toContain('find');
  });

  test('bound to state it passes', () => {
    expect(codes(checkPage([days({ $bind: 'state.atoms.month' })]))).not.toContain('IR181');
  });
});
