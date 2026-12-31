import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const node = (use: string, props: Record<string, unknown>): CompositionNode => ({ use, props }) as CompositionNode;

describe('looks for steps, lists of options, ribbons and marks (0215)', () => {
  test('steps take a tone for the current one, a line weight and one line that scrolls', () => {
    expect(codes(checkPage([node('list', { look: 'steps', chosentone: 'accent', thickness: 'thick', overflow: 'scroll' })]))).toEqual([]);
  });

  test('options may be filled when chosen and drawn with no panel, a filled stack may fold its corner', () => {
    expect(codes(checkPage([node('stack', { look: 'options', edge: 'none', chosenfill: true, chosentone: 'accent' })]))).toEqual([]);
    expect(codes(checkPage([node('stack', { wash: 'danger-solid', foldcorner: 'end' })]))).toEqual([]);
  });

  test('an inline list may be numbered, from a number of its own', () => {
    expect(codes(checkPage([node('list', { kind: 'inline-numbered', start: 3 })]))).toEqual([]);
  });

  test.each([
    ['list', { chosentone: 'accent' }],
    ['list', { look: 'steps', chosentone: 'disabled' }],
    ['list', { overflow: 'scroll' }],
    ['stack', { chosenfill: true }],
    ['stack', { foldcorner: 'end' }],
    ['layer', { circlemarks: true }],
    ['icon', { framed: true, controlsize: 'small', name: 'info' }],
  ] as const)('%s refuses %p', (use, props) => {
    expect(codes(checkPage([node(use, props)]))).not.toEqual([]);
  });
});
