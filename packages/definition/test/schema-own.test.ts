import { expect, test } from 'bun:test';
import { validate } from '../src/schema.ts';
import type { Schema } from '../src/types.ts';

test('a field is allowed only when the shape itself names it, never by what every object has', () => {
  const shape: Schema = { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] };
  expect(validate({ slug: 'a' }, shape)).toEqual([]);
  for (const name of ['constructor', 'toString', 'hasOwnProperty', 'valueOf']) expect(validate({ slug: 'a', [name]: 'x' }, shape)).not.toEqual([]);
  expect(validate(JSON.parse('{"slug":"a","__proto__":{"x":1}}'), shape)).not.toEqual([]);
  // A required field must be the object's own, not one every object has.
  expect(validate({}, { type: 'object', properties: { toString: { type: 'string' } }, required: ['toString'] } as Schema)).not.toEqual([]);
});
