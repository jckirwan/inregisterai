import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scopeAt, withKeys } from '../src/keys.ts';
import type { Finding } from '../src/types.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(source: string, name = 'Card.tsx'): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-keys-'));
  made.push(folder);
  mkdirSync(join(folder, name, '..'), { recursive: true });
  writeFileSync(join(folder, name), source);
  return folder;
}

function finding(line: number, file = 'Card.tsx', kind: Finding['kind'] = 'typed-in-colour'): Finding {
  return { kind, file, line, what: 'what', instead: 'instead' };
}

const CARD = ['export function Card() {', '  const a = "#fff";', '  return <div style={{ color: "#fff" }}>x</div>;', '}', ''];

describe('keys', () => {
  test('a key is 16 lowercase hex characters', () => {
    const folder = folderWith(CARD.join('\n'));
    expect(withKeys(folder, [finding(3)], '1')[0]?.key).toMatch(/^[0-9a-f]{16}$/);
  });

  test('moving code down 20 lines changes no key', () => {
    const before = withKeys(folderWith(CARD.join('\n')), [finding(2), finding(3)], '1');
    const after = withKeys(folderWith(`${'\n'.repeat(20)}${CARD.join('\n')}`), [finding(22), finding(23)], '1');
    expect(after.map(f => f.key)).toEqual(before.map(f => f.key));
  });

  test('editing the finding line changes its key; editing another line does not', () => {
    const base = withKeys(folderWith(CARD.join('\n')), [finding(3)], '1')[0]?.key;
    const edited = CARD.map((l, i) => (i === 2 ? l.replace('x</div>', 'y</div>') : l));
    expect(withKeys(folderWith(edited.join('\n')), [finding(3)], '1')[0]?.key).not.toBe(base);
    const other = CARD.map((l, i) => (i === 1 ? '  const a = 1;' : l));
    expect(withKeys(folderWith(other.join('\n')), [finding(3)], '1')[0]?.key).toBe(base);
  });

  test('the same snippet twice in one scope gets two different keys', () => {
    const folder = folderWith('function A() {\n  return <i style={{ a: "#fff", b: "#fff" }} />;\n}\n');
    const [one, two] = withKeys(folder, [finding(2), finding(2)], '1');
    expect(one?.key).not.toBe(two?.key);
  });

  test('the same snippet in two functions gets different keys', () => {
    const folder = folderWith('function A() {\n  return "#fff";\n}\nfunction B() {\n  return "#fff";\n}\n');
    const [one, two] = withKeys(folder, [finding(2), finding(5)], '1');
    expect(one?.key).not.toBe(two?.key);
  });

  test('CRLF and LF give the same keys', () => {
    const lf = withKeys(folderWith(CARD.join('\n')), [finding(3)], '1')[0]?.key;
    const crlf = withKeys(folderWith(CARD.join('\r\n')), [finding(3)], '1')[0]?.key;
    expect(crlf).toBe(lf);
  });

  test('carries the folder', () => {
    const folder = folderWith(CARD.join('\n'), 'ui/Card.tsx');
    expect(withKeys(folder, [finding(3, 'ui/Card.tsx')], '1')[0]?.folder).toBe('ui');
  });

  test('a file that cannot be read throws an error naming the file', () => {
    const folder = folderWith('x');
    expect(() => withKeys(folder, [finding(1, 'Gone.tsx')], '1')).toThrow('Gone.tsx');
  });
});

describe('scopeAt', () => {
  test.each([
    ['function Card() {', 'Card'],
    ['export default function Card(props) {', 'Card'],
    ['export async function load() {', 'load'],
    ['const Card = () => {', 'Card'],
    ['export const useThing = makeHook(', 'useThing'],
    ['class Card extends X {', 'Card'],
  ])('%s', (line, name) => {
    expect(scopeAt([line, '  body'], 1)).toBe(name);
  });
  test('an indented local declaration is not a scope', () => {
    expect(scopeAt(['function Card() {', '  const a = 1;', '  return <b/>;'], 2)).toBe('Card');
  });
  test('nothing declared gives (file)', () => {
    expect(scopeAt(['import x from "y";', '<b/>'], 1)).toBe('(file)');
  });
});
