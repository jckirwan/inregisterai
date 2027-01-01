import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { spaced } from '../src/behaviours/dictate.ts';
import { marked } from '../src/blocks/marks.ts';
import { maskShape, stepped, thousandsShape } from '../src/blocks/mask.ts';

type Seen = Record<string, unknown> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'typing.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('shapes, marks and spoken words (0194)', () => {
  test('a mask may hold its letters to a set, in either case, and still takes digits', () => {
    expect(maskShape('******', 'abcdef').read('1aXbzF9')).toBe('1abF9');
  });

  test('a number with fixed decimals takes no more, and fills them in when left', () => {
    const shape = thousandsShape('en', 2);
    expect(shape.read('1,234.567')).toBe('1234.56');
    expect([shape.settle?.('5'), shape.settle?.('.5'), shape.settle?.('3.146'), shape.settle?.('')]).toEqual(['5.00', '0.50', '3.15', '']);
    expect(thousandsShape('en', 0).read('12.5')).toBe('125');
  });

  test('a step keeps to its ends and its decimals', () => {
    expect([stepped('0.2', 0.1, undefined, undefined), stepped('9', 5, 0, 10), stepped('', -1, 0, undefined)]).toEqual(['0.3', '10', '0']);
  });

  test('the odd pieces are the signed words, and a sign inside a word is none', () => {
    expect(marked('hi @ada, a@b #x', '@#')).toEqual(['hi ', '@ada,', ' a@b ', '#x', '']);
  });

  test('spoken words go in with a space where there is none', () => {
    expect([spaced('', ' hello '), spaced('a', 'b'), spaced('a ', 'b')]).toEqual(['hello', ' b', 'b']);
  });
});

describe('tags, mentions, files and number fields (0194)', () => {
  test('tag-entry splits by its own characters, gives each entry a key, takes on leaving, and takes nothing when closed', () => {
    expect(seen['split']).toEqual([['a', 'a'], 2]);
    expect(seen['leaving']).toEqual(['later']);
    expect(seen['closed']).toBe(0);
  });

  test('an unfinished masked value goes back to the last good one, and the words are said', () => {
    expect(seen['restored']).toEqual(['ff0000', 'Six letters or digits']);
  });

  test('a number with a step is a spin button the arrows move', () => {
    expect(seen['spun']).toEqual(['spinbutton', '10.50', '10.50']);
  });

  test('a file field drawn as a box or an area is named by the words it shows', () => {
    expect(seen['box']).toEqual(['Pick a file', true]);
    expect(seen['area']).toEqual(['Drop or choose', 'PDF only', true]);
  });

  test('a mention is put in at the caret and taken away whole', () => {
    expect(seen['mention']).toEqual(['hi @ada ', 'hi  ']);
  });

  test('nothing is logged', () => {
    expect(seen.errors).toEqual([]);
  });
});
