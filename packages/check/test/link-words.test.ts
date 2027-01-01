import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { $word: 'plans.choose' } as const;
const node = (use: string, props: Readonly<Record<string, unknown>> = {}, more: Readonly<Record<string, unknown>> = {}): CompositionNode => ({ use, props, ...more }) as unknown as CompositionNode;
const link = (props: Readonly<Record<string, unknown>>): CompositionNode => node('outside-link', { href: 'https://example.com', ...props }, { text: { label: word } });
const words = node('text', {}, { text: { text: word } });
const row = (...items: CompositionNode[]): CompositionNode => node('row', {}, { slots: { items } });
const stack = (...items: CompositionNode[]): CompositionNode => node('stack', {}, { slots: { items } });
const heading = (props: Readonly<Record<string, unknown>>, more: Readonly<Record<string, unknown>> = {}): CompositionNode => node('heading', { rank: 2, ...props }, more);

describe('IR197: a link with no line stands alone (0272)', () => {
  test.each([
    ['in a stack, under words', stack(words, link({ underline: 'none' }))],
    ['in a row of links', row(link({ underline: 'none' }), link({ underline: 'hover', tone: 'muted' }))],
    ['beside words, bold', row(words, link({ underline: 'none', weight: 'bold' }))],
    ['beside words, with its line', row(words, link({}))],
    ['drawn as a button beside words', row(words, link({ look: 'button' }))],
  ])('passes %s', (_, one) => {
    expect(codes(checkPage([one]))).toEqual([]);
  });

  test.each([
    ['beside words in a row', row(words, link({ underline: 'none' }))],
    ['in a row inside that row', row(words, row(link({ underline: 'hover' })))],
  ])('refuses one %s', (_, one) => {
    expect(codes(checkPage([one]))).toEqual(['IR197']);
  });
});

describe('IR198: a heading says its own words or holds one link (0273)', () => {
  test('one link and no text passes', () => {
    expect(codes(checkPage([heading({}, { slots: { link: [link({ underline: 'none', cover: true })] } })]))).toEqual([]);
  });

  test.each([
    ['no words at all', heading({})],
    ['words beside a link', heading({}, { text: { text: word }, slots: { link: [link({})] } })],
  ])('refuses %s', (_, one) => {
    expect(codes(checkPage([one]))).toEqual(['IR198']);
  });
});
