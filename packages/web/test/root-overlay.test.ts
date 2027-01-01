import { describe, expect, test } from 'bun:test';
import { rootOverlay } from '../src/render/local.ts';

type Card = NonNullable<Parameters<typeof rootOverlay>[0]>;

describe('the one overlay at the root of a composition', () => {
  // The same walk the check does at the door, run where a page is drawn. The count is of times a card's blocks are read.
  test('reads each card once, however often the level above places it', () => {
    let reads = 0;
    const entries: Record<string, unknown> = { dialog: { name: 'dialog', kind: 'coded', level: 'atom', control: 'dialog' } };
    for (let level = 0; level < 20; level += 1) {
      const composition = level === 0 ? [{ use: 'dialog', handle: 'box' }] : [{ use: `level-${level - 1}` }, { use: `level-${level - 1}` }];
      entries[`level-${level}`] = Object.defineProperty({ name: `level-${level}`, kind: 'composition' }, 'composition', { get: () => ((reads += 1), composition) });
    }
    expect(rootOverlay(entries['level-19'] as Card, entries as never)).toBeUndefined();
    expect(reads).toBe(20);
  });

  test('is found through a composition of one', () => {
    const inner = { use: 'dialog', handle: 'box' };
    const entries = { dialog: { kind: 'coded', level: 'atom', control: 'dialog' }, ask: { kind: 'composition', composition: [inner] }, wrapped: { kind: 'composition', composition: [{ use: 'ask' }] } };
    expect(rootOverlay(entries.wrapped as unknown as Card, entries as never)).toEqual({ use: 'ask' } as never);
  });
});
