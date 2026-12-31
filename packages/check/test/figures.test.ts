/** The rule on a chart's names (IR244) through blocks that hand its series on, and what that costs. */
import { expect, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkFigures } from '../src/figures.ts';

const bind = (path: string): { $bind: string } => ({ $bind: path });
const block = (name: string, uses: readonly unknown[]): unknown => ({
  name,
  level: 'block',
  kind: 'composition',
  file: `${name}.json`,
  text: { one: { required: false }, two: { required: false } },
  composition: uses,
});
const plot = { use: 'plot', props: { series: bind('props.series') }, text: { nameone: bind('text.one'), nametwo: bind('text.two') } };
const page = (use: string, text: unknown): unknown => ({ name: 'home', level: 'page', kind: 'composition', file: 'home.json', composition: [{ use, props: { series: [{ value: 'a' }, { value: 'b' }] }, text }] });
const check = (cards: readonly unknown[]): string[] =>
  checkFigures({ entries: Object.fromEntries((cards as { name: string }[]).map(card => [card.name, card])) } as unknown as Definition).map(problem => `${problem.code} ${problem.fix}`);

test('a series handed on through two blocks needs its name where the list is given', () => {
  const inner = block('inner', [plot]);
  const outer = block('outer', [{ use: 'inner', props: { series: bind('props.series') }, text: { one: bind('text.two'), two: bind('text.one') } }]);
  expect(check([inner, outer, page('outer', { two: 'First' })])).toEqual(['IR244 Give "one" from words or content.']);
  expect(check([inner, outer, page('outer', { one: 'Second', two: 'First' })])).toEqual([]);
});

test('blocks nested in blocks, each used several times with its names swapped, add to the work and do not multiply it', () => {
  const cards: unknown[] = [block('deep0', [plot, plot])];
  for (let at = 1; at <= 40; at += 1) {
    const use = (one: string, two: string): unknown => ({ use: `deep${at - 1}`, props: { series: bind('props.series') }, text: { one: bind(`text.${one}`), two: bind(`text.${two}`) } });
    cards.push(block(`deep${at}`, [use('one', 'two'), use('two', 'one'), use('one', 'two')]));
  }
  expect(check([...cards, page('deep40', { one: 'First' })])).toEqual(['IR244 Give "two" from words or content.']);
}, 5_000);

test('a block that holds itself ends', () => {
  const uses = (name: string): unknown => ({ use: name, props: { series: bind('props.series') } });
  expect(() => check([block('round', [uses('back')]), block('back', [uses('round'), plot]), page('round', {})])).not.toThrow();
});
