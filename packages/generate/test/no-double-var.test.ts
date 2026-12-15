import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../src/index.ts';

test('no generated file wraps a var() in another var()', () => {
  const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
  const bad = generate(definition).filter(file => typeof file.content === 'string' && file.content.includes('var(var('));
  expect(bad.map(file => file.path)).toEqual([]);
});
