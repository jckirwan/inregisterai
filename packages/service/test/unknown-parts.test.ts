/**
 * The door never says it took something it did not. A part it does not know is refused, wherever the change names its
 * parts, and so is a change that would write nothing.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-parts-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
});

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

const busy = { button: { label: '#nav.home' } };

describe('a part the door does not know is refused', () => {
  const unknown: [string, unknown, string][] = [
    ['beside the other parts', { gadgets: { double: {} } }, 'gadgets'],
    ['beside a part it does know', { words: { en: { 'nav.home': 'Home' } }, gadgets: {} }, 'gadgets'],
    ['named as every object has it', { constructor: {} }, 'constructor'],
    ['in an edit', { edits: [{ card: 'saved-toast', at: '0', after: busy, note: 'x' }] }, 'note'],
    ['in remove', { remove: { cards: ['menu'] } }, 'cards'],
    ['in assets', { assets: { sounds: [{ name: 'ping' }] } }, 'sounds'],
  ];
  for (const [where, change, part] of unknown) {
    test(where, () => {
      for (const dryRun of [false, true]) {
        const version = registry.version;
        const answer = registry.register(change as Change, { maintainer: true, dryRun });
        expect(answer.accepted).toBe(false);
        expect(answer.written).toEqual([]);
        expect(registry.version).toBe(version);
        expect(answer.problems[0]?.code).toBe('IR900');
        expect(answer.problems[0]?.message).toContain(`"${part}"`);
        expect(answer.problems[0]?.fix).toContain('takes');
      }
    });
  }
});

test('a name no map can hold is refused, however deep it is', () => {
  for (const change of ['{ "__proto__": {} }', '{ "words": { "en": { "__proto__": "x" } } }', '{ "calls": { "team.list": { "takes": { "__proto__": "string" } } } }']) {
    const answer = registry.register(JSON.parse(change) as Change, { maintainer: true });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('"__proto__" cannot be a name');
  }
});

describe('a change that would write nothing is refused', () => {
  const nothing: [string, Change][] = [
    ['no part at all', {}],
    ['empty parts', { cards: [], words: {}, edits: [] }],
    ['a language it has', { languages: ['es'] }],
    ['tiers taken away when there are none', { tiers: null }],
  ];
  for (const [name, change] of nothing) {
    test(name, () => {
      if (name.startsWith('tiers')) rmSync(join(tmp, 'definition', 'state', 'tiers.json'), { force: true });
      registry.reload();
      const version = registry.version;
      const answer = registry.register(change, { maintainer: true });
      expect(answer.accepted).toBe(false);
      expect(answer.problems.map(problem => problem.code)).toEqual(['IR900']);
      expect(registry.version).toBe(version);
    });
  }

  const absent: [string, Change][] = [
    ['a word', { words: { en: { 'no.such': null } } }],
    ['a brand setting', { brands: { a: { '--no-such': null } } }],
    ['an owner', { owners: { nosuch: null } }],
    ['a call', { calls: { 'no.such': null } }],
    ['a slice', { state: { 'no.such': null } }],
    ['an action', { actions: { 'no.such': null } }],
    ['a lock', { locks: { nosuch: null } }],
    ['a name every object has', { calls: { constructor: null } as unknown as Record<string, null> }],
  ];
  for (const [name, change] of absent) {
    test(`taking out what is not there: ${name}`, () => {
      const answer = registry.register(change, { maintainer: true });
      expect(answer.accepted).toBe(false);
      expect(answer.problems[0]?.message).toContain('to take out');
      expect(answer.written).toEqual([]);
    });
  }
});

test('over MCP the same part is refused with the same words, and is not dropped on the way', async () => {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await Promise.all([mcpServer(registry, '1', undefined, { maintainer: true }).connect(theirs), client.connect(ours)]);
  for (const sent of [{ gadgets: {} }, { edits: [{ card: 'saved-toast', at: '0', after: busy, note: 'x' }] }, { assets: { images: [{ name: 'x', kind: 'image', variants: {}, licence: 'x', colour: 'red' }] } }]) {
    const answer = (await client.callTool({ name: 'register', arguments: sent })) as { isError?: boolean; content: { text: string }[] };
    expect(answer.isError).toBe(true);
    expect(answer.content[0]?.text).toContain('is not a part the door knows');
  }
  await client.close();
});
