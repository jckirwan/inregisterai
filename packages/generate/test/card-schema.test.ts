import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import { loadDefinition } from '@inregister/definition';
import { cardSchema } from '../src/card-schema.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
// The cards' own shapes carry this product's formats (route, columns), which a general validator does not know.
const validate = new Ajv2020({ strict: false, validateFormats: false, allErrors: false }).compile(cardSchema(SAMPLE));

const card = (composition: unknown): unknown => ({ name: 'x', level: 'molecule', kind: 'composition', purpose: 'A test.', composition });

describe('the schema for a card in the shorthand', () => {
  test('accepts every page and composite in the sample', () => {
    const files = ['compositions', 'pages'].flatMap(folder => readdirSync(join(ROOT, 'definition', folder)).map(name => join(ROOT, 'definition', folder, name)));
    expect(files.length).toBeGreaterThan(15);
    for (const file of files) {
      const ok = validate(JSON.parse(readFileSync(file, 'utf8')));
      expect({ file, ok }).toEqual({ file, ok: true });
    }
  });

  test('accepts the long form too', () => {
    expect(validate(card([{ use: 'heading', props: { rank: 2 }, text: { text: { $word: 'a' } } }]))).toBe(true);
  });

  test('refuses a block that is not on the shared list', () => {
    expect(validate(card([{ hedding: { rank: 2, text: '#a' } }]))).toBe(false);
  });

  test('refuses a setting the block does not have', () => {
    expect(validate(card([{ heading: { rank: 2, text: '#a', colour: 'red' } }]))).toBe(false);
  });

  test('refuses a block with a required word left out', () => {
    expect(validate(card([{ heading: { rank: 2 } }]))).toBe(false);
  });

  test('refuses plain words where a word from the content side is needed', () => {
    expect(validate(card([{ heading: { rank: 2, text: 'Hello' } }]))).toBe(false);
  });

  test('refuses a setting of the wrong kind', () => {
    expect(validate(card([{ heading: { rank: 'two', text: '#a' } }]))).toBe(false);
  });
});
