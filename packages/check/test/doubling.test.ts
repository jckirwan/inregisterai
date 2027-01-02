import { describe, expect, test } from 'bun:test';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { fieldLookFloors } from '../src/field-look-floors.ts';
import { checkLinkWords } from '../src/link-words.ts';
import { checkScales } from '../src/scales.ts';
import { overlayHandles } from '../src/walk.ts';
import { SAMPLE } from './helpers.ts';

/*
 * A few small cards that each place the one below twice. Followed use by use, the work doubles at each level, and the check
 * runs inside the registry. The count here is of times a card's blocks are read, which no busy machine changes.
 */
const LEVELS = 20;

interface Doubled {
  readonly definition: Definition;
  readonly top: BlockCard;
  readonly reads: () => number;
}

/** The sample's coded blocks and the levels, with `leaf` at the bottom and `above` placing the level below, twice a card. */
function doubled(leaf: CompositionNode, above: (below: string, which: number) => CompositionNode, more: Readonly<Record<string, unknown>> = {}): Doubled {
  let reads = 0;
  const entries: Record<string, unknown> = Object.fromEntries(Object.entries(SAMPLE.entries).filter(([, card]) => card.kind === 'coded'));
  for (let level = 0; level < LEVELS; level += 1) {
    const composition = level === 0 ? [leaf] : [above(`level-${level - 1}`, 0), above(`level-${level - 1}`, 1)];
    const card = { name: `level-${level}`, level: 'block', kind: 'composition', purpose: 'One level.', file: `compositions/level-${level}.json` };
    entries[card.name] = Object.defineProperty(card, 'composition', { enumerable: true, get: () => ((reads += 1), composition) });
  }
  Object.assign(entries, more);
  return { definition: { ...SAMPLE, entries, variants: {} } as unknown as Definition, top: entries[`level-${LEVELS - 1}`] as BlockCard, reads: () => reads };
}

const node = (value: Readonly<Record<string, unknown>>): CompositionNode => value as unknown as CompositionNode;

describe('a card placed twice at every level is read about once', () => {
  test('a field look handed down from a setting (0235)', () => {
    const through = { $bind: 'props.look' };
    const page = { name: 'test-page', level: 'page', kind: 'composition', route: '/t', purpose: 'A page.', file: 'pages/test.json', composition: [node({ use: `level-${LEVELS - 1}`, props: { look: 'filled' } })] };
    const made = doubled(node({ use: 'text-field', props: { look: through } }), below => node({ use: below, props: { look: through } }), { 'test-page': page });
    expect(fieldLookFloors(made.definition).map(floor => floor.on)).toContain('--field-filled-surface');
    expect(made.reads()).toBeLessThan(LEVELS * 5);
  });

  test('the search for the one overlay at the root of a composition', () => {
    const dialog = node({ use: 'dialog', handle: 'box' });
    const made = doubled(dialog, below => node({ use: below }));
    const page = { name: 'asks', level: 'block', kind: 'composition', composition: [node({ use: made.top.name, handle: 'top' })] };
    expect(overlayHandles(made.definition, page as unknown as BlockCard).size).toBe(0);
    expect(made.reads()).toBeLessThan(LEVELS * 5);
  });

  const bare = (held: string): unknown => ({ name: 'test-bar', level: 'block', kind: 'composition', purpose: 'A bar.', file: 'compositions/test-bar.json', composition: [node({ use: 'bar', props: { stick: 'bottom', hug: true, bare: true }, slots: { body: [node({ use: held })] } })] });

  test.each([
    ['filled', { use: 'button', props: { emphasis: 'primary' } }, false],
    ['not filled', { use: 'text' }, true],
  ])('what a bare bar holds, %s at the bottom (IR188)', (_, leaf, refused) => {
    const made = doubled(node(leaf), below => node({ use: below }), { 'test-bar': bare(`level-${LEVELS - 1}`) });
    expect(checkScales(made.definition).some(problem => problem.code === 'IR188')).toBe(refused);
    // The other rules of the scales walk each card a few times, whatever is in it.
    expect(made.reads()).toBeLessThan(LEVELS * 20);
  });

  test('what a use puts in a slot, handed down through every level (IR188)', () => {
    const made = doubled(node({ outlet: 'body' }), below => node({ use: below, slots: { body: [node({ outlet: 'body' })] } }), {
      'test-bar': bare(`level-${LEVELS - 1}`),
    });
    checkScales(made.definition);
    expect(made.reads()).toBeLessThan(LEVELS * LEVELS * 10);
  });
});

test('links that are too many to read are refused, never passed unread (IR197)', () => {
  const made = doubled(node({ use: 'link', props: { to: '/a', label: 'A', underline: 'none' } }), below => node({ use: below }));
  expect(checkLinkWords(made.definition).map(problem => [problem.code, problem.message])).toEqual([['IR197', 'The compositions place one another too many times over to read every link in them.']]);
});
