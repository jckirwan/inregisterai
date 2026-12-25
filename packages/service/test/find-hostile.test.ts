import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { iconsMeant } from '@inregister/definition';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'inregister-find-hostile-'));
const HOSTILE = `icons ${Array.from({ length: 20_000 }, (_, at) => `w${at}`).join(' ')}`.slice(0, 100_000);
let registry: Registry;

beforeAll(() => {
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
  registry.findIcons('trash');
}, 60_000);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const timed = async <T>(work: () => T | Promise<T>): Promise<{ took: number; gave: T }> => {
  const started = performance.now();
  const gave = await work();
  return { took: performance.now() - started, gave };
};

describe('a hostile search does little work (#375)', () => {
  test('for icons', async () => {
    const { took, gave } = await timed(() => [registry.findIcons(HOSTILE), iconsMeant(HOSTILE, ['trash']), iconsMeant('trash', [HOSTILE, 'trash'])]);
    expect(gave).toEqual([[], [], ['trash']]);
    expect(took).toBeLessThan(500);
  });

  test('at the MCP door, which refuses it in plain words', async () => {
    const [near, far] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '1' });
    await mcpServer(registry, '0.0.0').connect(far);
    await client.connect(near);
    const { took, gave } = await timed(() => client.callTool({ name: 'find', arguments: { query: HOSTILE } }));
    expect(gave.isError).toBe(true);
    expect(JSON.stringify(gave.content)).toContain('A search is at most 500 characters.');
    expect(took).toBeLessThan(500);
    await client.close();
  });
});
