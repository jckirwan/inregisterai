import { expect, test } from 'bun:test';
import { expandSchema, fileFields, provides, shortenSchema, toTypeScript, validate } from '../src/index.ts';

test('a file is a shape of its own, alone or in a list (0158)', () => {
  const problems: string[] = [];
  const takes = expandSchema({ note: 'string', cv: 'file', 'photos?': ['file'], inner: { cv: 'file' } }, problems, 'test');
  expect(problems).toEqual([]);
  expect(takes).toEqual({
    type: 'object',
    properties: { note: { type: 'string' }, cv: { type: 'file' }, photos: { type: 'array', items: { type: 'file' } }, inner: { type: 'object', properties: { cv: { type: 'file' } }, required: ['cv'] } },
    required: ['note', 'cv', 'inner'],
  });
  expect(shortenSchema(takes)).toEqual({ note: 'string', cv: 'file', 'photos?': ['file'], inner: { cv: 'file' } });
  // Only those at the top are the call's files. One inside a group is refused by the check.
  expect(fileFields(takes)).toEqual(['cv', 'photos']);
  expect(toTypeScript({ type: 'array', items: { type: 'file' } })).toBe('readonly (Blob)[]');
});

test('only a file is a file', () => {
  const file = new File(['x'], 'cv.pdf', { type: 'application/pdf' });
  expect(validate(file, { type: 'file' })).toEqual([]);
  expect(validate([file, new Blob(['y'])], { type: 'array', items: { type: 'file' } })).toEqual([]);
  for (const wrong of ['cv.pdf', {}, null, [file]]) expect(validate(wrong, { type: 'file' })).toHaveLength(1);
  // And a file is no other kind of value.
  expect(validate(file, { type: 'object' })).toEqual(['value must be object, but is file']);
  expect(provides({ type: 'string' }, { type: 'file' })).toEqual(['it should be file, but is string']);
});
