import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

/**
 * A gateway call whose session was renewed a moment ago is answered "retry" (0060, security review 2). The generated
 * client sends it once more, so the browser sends the cookie the refresh set, and never more than once.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

interface Client {
  createClient(options: { baseUrl: string; gateway: string; fetch: typeof fetch }): { call(name: string, input?: unknown): Promise<unknown> };
}

let dir = '';
let client: Client;

beforeAll(async () => {
  const definition = {
    ...SAMPLE,
    contract: {
      ...SAMPLE.contract,
      apis: { ...SAMPLE.contract.apis, account: { purpose: 'Our own backend.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
      calls: { ...SAMPLE.contract.calls, 'account.me': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object' } } },
    },
  } as unknown as Definition;
  dir = mkdtempSync(join(tmpdir(), 'ir-retry-'));
  const file = contractFiles(definition).find(item => item.path === 'contract/client.ts');
  writeFileSync(join(dir, 'client.ts'), file?.content ?? '');
  client = (await import(join(dir, 'client.ts'))) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const retry = (): Response => Response.json({ error: 'retry' }, { status: 409, headers: { 'ir-retry': 'once' } });

test('a gateway call answered "retry" is sent once more, and its answer is used', async () => {
  const answers = [retry(), Response.json({ name: 'Ada' })];
  let sent = 0;
  const api = client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: (async () => ((sent += 1), answers.shift() as Response)) as unknown as typeof fetch });
  expect(await api.call('account.me')).toEqual({ name: 'Ada' });
  expect(sent).toBe(2);
});

test('a second "retry" is an error: the call is never sent a third time', async () => {
  let sent = 0;
  const api = client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: (async () => ((sent += 1), retry())) as unknown as typeof fetch });
  await expect(api.call('account.me')).rejects.toMatchObject({ status: 409 });
  expect(sent).toBe(2);
});

test('a plain 409 from an API is not a retry', async () => {
  let sent = 0;
  const api = client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: (async () => ((sent += 1), Response.json({ error: 'conflict' }, { status: 409 }))) as unknown as typeof fetch });
  await expect(api.call('account.me')).rejects.toMatchObject({ status: 409 });
  expect(sent).toBe(1);
});
