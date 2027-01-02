import { expect, test } from 'bun:test';
import type { BlockCard } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { mixesOf } from './mixes.ts';

const definition = { manifest: { brands: ['a'] } } as unknown as WebDefinition;
const card = (name: string, properties: Record<string, object>): Pick<BlockCard, 'name' | 'props' | 'text'> => ({ name, props: { type: 'object', properties } }) as unknown as Pick<BlockCard, 'name' | 'props' | 'text'>;
const mixes = (one: ReturnType<typeof card>): Record<string, unknown>[] => [...mixesOf(definition)(one)].map(mix => mix.props);

const OLD = { side: { enum: ['start', 'end', 'top', 'bottom'] }, tone: { enum: ['muted', 'text', 'accent'] }, giveway: { type: 'boolean' } };

test('a new setting on a card changes nothing else its mixes hold', () => {
  const before = mixes(card('box', OLD)).slice(-150);
  const after = mixes(card('box', { extra: { type: 'boolean' }, ...OLD })).slice(-150).map(({ extra: _, ...rest }) => rest);
  expect(after).toEqual(before);
});

test('what is named as needed together is drawn with every value, whatever else a card takes', () => {
  const drawn = mixes(card('overlay', OLD));
  for (const side of OLD.side.enum) expect(drawn).toContainEqual({ side, giveway: true });
});
