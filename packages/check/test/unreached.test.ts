import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { checkUnreached } from '../src/unreached.ts';
import { addComposite, codes, SAMPLE } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(30_000);

/** IR361 follows cards inside cards. It reads each card once, however many ways lead to it, and gets cycles right. */
type Card = Omit<BlockCard, 'file' | 'kind' | 'purpose'>;
const use = (name: string): CompositionNode => ({ use: name });
const row = (...items: CompositionNode[]): CompositionNode => ({ use: 'row', slots: { items } });
const card = (name: string, composition: CompositionNode[]): Card => ({ name, level: 'block', composition }) as Card;
const press: CompositionNode = { use: 'button' };

function found(cards: readonly Card[]): string[] {
  const d = structuredClone(SAMPLE) as Mutable<Definition>;
  for (const one of cards) addComposite(d, one);
  return codes(checkUnreached(d as Definition).filter(problem => problem.where.includes('the-set')));
}
const set = (...items: CompositionNode[]): Card => card('the-set', [{ use: 'stack', behaviours: [{ use: 'roving-focus' }], slots: { items } }]);
/** Cards that each hold the next one twice, `deep` times over. */
const doubling = (deep: number, last: CompositionNode[]): Card[] => Array.from({ length: deep + 1 }, (_, at) => card(`twice-${at}`, at === deep ? last : [row(use(`twice-${at + 1}`), use(`twice-${at + 1}`))]));

describe('roving-focus over cards inside cards', () => {
  test('a chain sixty deep that holds each card twice is read at once', () => {
    expect(found([...doubling(60, [{ use: 'divider' }]), set(use('twice-0'))])).toEqual([]);
    expect(found([...doubling(60, [row(press)]), set(use('twice-0'))])).toEqual(['IR361']);
  });
  test('cards that hold each other end, and a control found later still counts for the card read first', () => {
    const cycle = [card('round-a', [use('round-b'), row(press)]), card('round-b', [use('round-a')])];
    for (const first of ['round-a', 'round-b']) expect(found([...cycle, set(use(first))])).toEqual(['IR361']);
    expect(found([...cycle, set(use('round-a')), ])).toEqual(['IR361']);
    expect(found([card('round-a', [use('round-b')]), card('round-b', [use('round-a')]), set(use('round-a'))])).toEqual([]);
  });
});
