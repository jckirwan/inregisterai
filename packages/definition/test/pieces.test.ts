import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { loadDefinition } from '../src/index.ts';
import { piecesOf } from '../src/pieces-of.ts';
import { assemble, pieceKey } from '../src/pieces.ts';
import { webBundle } from '../../generate/src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
/** The sample's web definition, as a follower of `definition` gets it. */
const sample = JSON.parse(JSON.stringify(webBundle(loadDefinition(join(ROOT, 'definition'))))) as Record<string, any>;

const valuesOf = (pieces: ReturnType<typeof piecesOf>): Record<string, unknown> => Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.value]));
const hashesOf = (web: Record<string, unknown>): Record<string, string> => Object.fromEntries(Object.entries(piecesOf(web)).map(([name, piece]) => [name, piece.hash]));

describe('the pieces of a web definition (0124)', () => {
  test('assembling the pieces of the sample gives the same web definition back', () => {
    const pieces = piecesOf(sample);
    // Sent and read again, as over the socket.
    const sent = JSON.parse(JSON.stringify(valuesOf(pieces))) as Record<string, unknown>;
    expect(assemble(sent)).toEqual(sample);
  });

  test('the pieces are the ones the record names', () => {
    const names = Object.keys(piecesOf(sample));
    const entries = Object.values(sample['entries']) as { level: string; name: string }[];
    const expected = [
      'app',
      'assets',
      'atoms',
      'library',
      ...entries.filter(card => card.level !== 'atom').map(card => `${card.level}:${card.name}`),
      ...Object.keys(sample['words']).map(language => `words:${language}`),
      ...Object.entries(sample['content'] as Record<string, object>).flatMap(([key, languages]) => Object.keys(languages).map(language => `content:${key}:${language}`)),
    ].sort();
    expect(names).toEqual(expected);
    expect(pieceKey('block:dialog')).toBe('def:block:dialog');
  });

  test('a hash is SHA-256 of the value with its names sorted, cut to 16 hex characters', () => {
    const web = { words: { en: { b: 'two', a: { d: 1, c: [2, 1] } } } };
    const wanted = createHash('sha256').update('{"a":{"c":[2,1],"d":1},"b":"two"}').digest('hex').slice(0, 16);
    expect(piecesOf(web)['words:en']!.hash).toBe(wanted);
  });

  test('the order names were written in does not change a hash, and nothing JSON leaves out counts', () => {
    expect(hashesOf({ words: { en: { a: '1', b: '2' } } })).toEqual(hashesOf({ words: { en: { b: '2', a: '1', gone: undefined } } }));
  });

  test('one change changes one hash', () => {
    const before = hashesOf(sample);
    const next = structuredClone(sample);
    const block = Object.values(next['entries'] as Record<string, { level: string; name: string; purpose: string }>).find(card => card.level === 'block')!;
    block.purpose = `${block.purpose} Changed.`;
    const after = hashesOf(next);
    expect(Object.keys(after).filter(name => after[name] !== before[name])).toEqual([`block:${block.name}`]);
  });

  test('note, index and fixed are no part of any piece', () => {
    expect(hashesOf({ ...sample, note: 'generated', index: { pieces: { a: 'b' } } })).toEqual(hashesOf(sample));
    expect(Object.keys(assemble(valuesOf(piecesOf({ ...sample, note: 'x', index: {} }))))).not.toContain('index');
  });

  test('a name a writer chose is only a name', () => {
    // JSON.parse makes "__proto__" a name of the object's own, as a registry's files do.
    const web = JSON.parse(
      '{"entries":{"__proto__":{"name":"__proto__","level":"block"},"constructor":{"name":"constructor","level":"page"}},"words":{"__proto__":{"a":"b"}},"content":{"__proto__":{"en":1},"toString":{"__proto__":2},"a:b":{"en":3}}}',
    ) as Record<string, unknown>;
    const pieces = piecesOf(web);
    expect(Object.keys(pieces)).toContain('block:__proto__');
    expect(Object.keys(pieces)).toContain('content:toString:__proto__');
    const whole = assemble(valuesOf(pieces)) as { entries: object; content: Record<string, object>; words: object };
    expect(Object.getPrototypeOf(whole.entries)).toBe(Object.prototype);
    expect(Object.keys(whole.entries).sort()).toEqual(['__proto__', 'constructor']);
    expect(Object.keys(whole.words)).toEqual(['__proto__']);
    expect(Object.keys(whole.content).sort()).toEqual(['__proto__', 'a:b', 'toString']);
    expect(Object.keys(whole.content['toString']!)).toEqual(['__proto__']);
  });

  test('a browser can use assemble: its file takes nothing from the machine', async () => {
    const source = await Bun.file(join(import.meta.dir, '..', 'src', 'pieces.ts')).text();
    expect(source).not.toMatch(/from 'node:/);
  });
});
