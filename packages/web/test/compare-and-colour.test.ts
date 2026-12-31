import { describe, expect, test } from 'bun:test';
import { colourCode } from '../src/code-colour.ts';
import { compareText } from '../src/compare-text.ts';

describe('code colouring and comparing (0210)', () => {
  test('the coloured parts, put together, are the code with its spaces', () => {
    const code = '  const name = "a // b"; // said\n\treturn f(12);';
    const parts = colourCode(code, 'javascript');
    expect(parts.map(part => part.text).join('')).toBe(code);
    expect(parts.filter(part => part.kind !== undefined).map(part => [part.kind, part.text])).toEqual([['keyword', 'const'], ['string', '"a // b"'], ['comment', '// said'], ['keyword', 'return'], ['name', 'f'], ['number', '12']]);
  });

  test('a key of JSON is a name and its words are a string', () => {
    expect(colourCode('{"a": "b"}', 'json').filter(part => part.kind !== undefined).map(part => part.kind)).toEqual(['name', 'string']);
  });

  test('two texts give the lines taken out and put in, with the words that differ', () => {
    const lines = compareText('same\nold word\nend', 'same\nnew word\nend');
    expect(lines.map(line => line.kind)).toEqual(['same', 'removed', 'added', 'same']);
    expect(lines[2]?.parts).toEqual([{ text: 'new', changed: true }, { text: ' word', changed: false }]);
  });
});
