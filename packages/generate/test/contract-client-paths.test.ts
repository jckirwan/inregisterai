/** The generated client sends a call only under its base, even with a definition made before the check held paths to that. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const BAD = ['@other.test/x', '.other.test/x', ':8080/x', 'other', '//other.test/x', '/\\other.test/x', '/\t/other.test', '/../x', '/a/%2e%2e/x'];

const calls = Object.fromEntries(
  BAD.flatMap((path, at) => [
    [`cms.bad${at}`, { purpose: 'One.', backend: { method: 'GET', path, api: 'cms' }, returns: {} }],
    [`own.bad${at}`, { purpose: 'One.', backend: { method: 'GET', path }, returns: {} }],
  ]),
);
const definition = {
  ...SAMPLE,
  contract: {
    ...SAMPLE.contract,
    apis: { cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, headers: { Authorization: { $secret: 'cms.token' } } } },
    calls: {
      ...SAMPLE.contract.calls,
      ...calls,
      'cms.good': { purpose: 'One.', backend: { method: 'GET', path: '/x', api: 'cms' }, returns: {} },
      'own.good': { purpose: 'One.', backend: { method: 'GET', path: '/x' }, returns: {} },
    },
  },
} as unknown as Definition;

interface Client {
  createClient(options: Record<string, unknown>): { call(name: string): Promise<unknown> };
}

let dir = '';
let client: Client;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ir-client-paths-'));
  const path = join(dir, 'client.ts');
  writeFileSync(path, contractFiles(definition).find(item => item.path === 'contract/client.ts')?.content ?? '');
  client = (await import(path)) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function made(baseUrl: string, address: string, connector = false) {
  const sent: string[] = [];
  const send = async (url: unknown): Promise<Response> => {
    sent.push(String(url));
    return new Response('{}');
  };
  const connect = async (request: { url: string }): Promise<unknown> => {
    sent.push(request.url);
    return {};
  };
  const api = client.createClient({ baseUrl, fetch: send, settings: { 'cms.url': address }, secrets: { 'cms.token': 'stand-in' }, ...(connector ? { connector: connect, connectors: { cms: connect } } : {}) });
  return { api, sent };
}

/** An empty one, a relative one, and ones with and without a path of their own. */
const BASES = ['', '/', '/api', 'api', 'https://own.test', 'https://own.test/v1/'];
const ADDRESSES = ['https://cms.test', 'https://cms.test/v1', 'https://cms.test/?route=', '/content', ''];

describe('a path that would leave its base', () => {
  test('is not sent, by fetch or by a connector', async () => {
    for (const connector of [false, true]) {
      for (const [at] of BAD.entries()) {
        for (const base of BASES) {
          const { api, sent } = made(base, 'https://cms.test/v1', connector);
          await expect(api.call(`own.bad${at}`)).rejects.toThrow(/was not sent|in its path/);
          await expect(api.call(`cms.bad${at}`)).rejects.toThrow(/was not sent|in its path/);
          expect(sent).toEqual([]);
        }
      }
    }
  });

  test('a plain path is sent from any base, on a server with no location', async () => {
    for (const base of BASES) {
      const { api, sent } = made(base, 'https://cms.test');
      await api.call('own.good');
      expect(sent).toEqual([`${base === '/' ? '' : base}/x`]);
    }
    for (const address of ADDRESSES) {
      const { api, sent } = made('', address);
      await api.call('cms.good');
      expect(sent).toEqual([`${address.replace(/\/+$/, '')}/x`]);
    }
  });
});
