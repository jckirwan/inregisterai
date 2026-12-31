import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const table = (widths: string, more: object = {}): CompositionNode =>
  ({ use: 'table', props: { widths, ...more }, text: { caption: { $word: 'nav.pricing' } }, slots: { headers: [{ use: 'text', text: { text: { $word: 'nav.pricing' } } }], cells: [] } }) as CompositionNode;

describe('IR176: the widths of a table are steps of the column scale', () => {
  test('words that are steps pass', () => {
    expect(codes(checkPage([table('narrow wide wide regular')]))).not.toContain('IR176');
  });

  test('fit and rest pass, and a grid, whose columns are fixed, takes no fit', () => {
    expect(codes(checkPage([table('fit rest regular', { cut: '2' })]))).toEqual([]);
    expect(codes(checkPage([table('narrow rest', { look: 'grid' })]))).not.toContain('IR176');
    const problem = checkPage([table('fit wide', { look: 'grid' })]).find(one => one.code === 'IR176');
    expect(problem?.message).toContain('"fit"');
    expect(problem?.fix).toContain('grid');
  });

  test('a cut column needs widths to be cut at (IR136)', () => {
    const { widths: _none, ...props } = { widths: '', cut: '2' };
    expect(codes(checkPage([{ ...table(''), props } as CompositionNode]))).toContain('IR136');
  });

  test('a bare number, or a word that is no step, is refused, saying the steps there are', () => {
    for (const widths of ['40 wide', 'narrow huge', '120px wide']) {
      const problems = checkPage([table(widths)]);
      expect(codes(problems)).toContain('IR176');
    }
    const problem = checkPage([table('narrow huge')]).find(one => one.code === 'IR176');
    expect(problem?.message).toContain('"huge"');
    expect(problem?.fix).toContain('"narrow", "regular" and "wide"');
  });
});
