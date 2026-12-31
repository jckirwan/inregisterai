import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { namedShape } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { feedsFor } from '../src/feeds.ts';
import { problemList } from '../src/problem.ts';
import { checkWith, codes, addComposite, addPage, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const photo = namedShape('picture') as object;
type Card = Omit<BlockCard, 'file' | 'kind' | 'purpose'>;
const takes = (properties: object): never => ({ type: 'object', properties }) as never;

/** Cards each of which places the next twice, `deep` times over, handing its setting on. `paths` says whether each hand-on is a different field. */
function chain(deep: number, paths: 'one' | 'two'): Card[] {
  const last: Card = { name: `link-${deep}`, level: 'block', props: takes({ p: photo }), composition: [{ use: 'image', props: { picture: { $bind: 'props.p' } } }] };
  const cards = [last];
  for (let at = deep - 1; at >= 0; at -= 1) {
    const use = (field: string): CompositionNode => ({ use: `link-${at + 1}`, props: { p: { $bind: paths === 'one' ? 'props.p' : `props.p.${field}` } } });
    cards.push({ name: `link-${at}`, level: 'block', props: takes({ p: {} }), composition: [use('a'), use('b')] });
  }
  return cards;
}

function read(deep: number, paths: 'one' | 'two') {
  const d = structuredClone(SAMPLE) as Mutable<Definition>;
  for (const card of chain(deep, paths)) addComposite(d, card);
  const out = problemList();
  const feeds = feedsFor(d as Definition, (block, name) => block.name === 'image' && name === 'picture', out)(d.entries['link-0'] as never);
  return { feeds, out };
}

describe('the settings cards hand on to the blocks inside them', () => {
  test('the same hand-on is kept once, so doubling cards stay one', () => {
    const { feeds, out } = read(60, 'one');
    expect(feeds.length).toBe(1);
    expect(out.length).toBe(0);
  });
  test('more than the most for one card is said, and no more is followed', () => {
    const { feeds, out } = read(60, 'two');
    expect(feeds.length).toBeLessThanOrEqual(200);
    expect(codes(out)).toContain('IR359');
  });
  test('a hand-on deeper than the most is said', () => {
    const d = structuredClone(SAMPLE) as Mutable<Definition>;
    addComposite(d, { name: 'deep', level: 'block', props: takes({ p: {} }), composition: [{ use: 'image', props: { picture: { $bind: `props.p.${'a.'.repeat(40)}b` } } }] });
    const out = problemList();
    const feeds = feedsFor(d as Definition, (block, name) => block.name === 'image' && name === 'picture', out)(d.entries['deep'] as never);
    expect(feeds.length).toBe(0);
    expect(codes(out)).toContain('IR359');
  });
  test('the whole check says it', () => {
    expect(codes(checkWith(d => { for (const card of chain(12, 'two')) addComposite(d, card); addPage(d, [{ use: 'link-0' }]); }))).toContain('IR359');
  });
});
