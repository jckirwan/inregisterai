import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

const FIND = {
  backend: { method: 'GET', path: '/v2/team/members/{id}' },
  purpose: 'One member.',
  takes: { type: 'object', properties: { id: { type: 'string' }, fields: { type: 'array', items: { type: 'string' } }, page: { type: 'integer' } }, required: ['id'] },
  returns: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
};

/** What the generated client file exports, as far as these tests use it. */
interface Client {
  ApiError: new (call: string, status: number) => Error & { status: number; call: string };
  createClient(options: { baseUrl: string; fetch: typeof fetch }): { call(name: string, input?: unknown): Promise<unknown> };
}

/** The sample with three more calls: a path blank with a query, a path blank with a body, and a delete. */
function withCalls(manifest: Record<string, unknown> = {}): Definition {
  const takesId = { type: 'object', properties: { id: { type: 'string' }, note: { type: 'string' } }, required: ['id'] };
  const returns = { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] };
  return {
    ...SAMPLE,
    manifest: { ...SAMPLE.manifest, ...manifest },
    contract: {
      ...SAMPLE.contract,
      calls: {
        ...SAMPLE.contract.calls,
        'member.find': FIND,
        'member.rename': { purpose: 'Rename.', backend: { method: 'PUT', path: '/v2/team/members/{id}' }, takes: takesId, returns },
        'member.remove': { purpose: 'Remove.', backend: { method: 'DELETE', path: '/v2/team/members/{id}' }, takes: takesId, returns },
      },
    },
  } as unknown as Definition;
}

let dir = '';
let client: Client;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ir-client-'));
  const file = contractFiles(withCalls()).find(item => item.path === 'contract/client.ts');
  const path = join(dir, 'client.ts');
  writeFileSync(path, file?.content ?? '');
  client = (await import(path)) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Seen = { url: string; method?: string; body?: string };

function fake(status = 200): { fetch: typeof fetch; seen: Seen[] } {
  const seen: Seen[] = [];
  const send = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    seen.push({ url: String(url), ...(init?.method === undefined ? {} : { method: init.method }), ...(typeof init?.body === 'string' ? { body: init.body } : {}) });
    return new Response(JSON.stringify({ ok: true, id: 'x' }), { status });
  };
  return { fetch: send as typeof fetch, seen };
}

describe('the generated client', () => {
  test('a path blank is filled from the field of the same name, and the field is not sent again', async () => {
    const { fetch: send, seen } = fake();
    await client.createClient({ baseUrl: 'https://api', fetch: send }).call('member.rename' as never, { id: 'a b/c', note: 'hi' } as never);
    expect(seen).toEqual([{ url: 'https://api/v2/team/members/a%20b%2Fc', method: 'PUT', body: '{"note":"hi"}' }]);
  });

  test('GET and DELETE send what is left in the query string', async () => {
    const { fetch: send, seen } = fake();
    const api = client.createClient({ baseUrl: '', fetch: send });
    await api.call('member.find' as never, { id: '7', fields: ['a', 'b'], page: 2 } as never);
    await api.call('member.remove' as never, { id: '7', note: 'left' } as never);
    expect(seen).toEqual([
      { url: '/v2/team/members/7?fields=a&fields=b&page=2', method: 'GET' },
      { url: '/v2/team/members/7?note=left', method: 'DELETE' },
    ]);
  });

  test('a call with nothing left sends no query and no body', async () => {
    const { fetch: send, seen } = fake();
    await client.createClient({ baseUrl: '', fetch: send }).call('member.find' as never, { id: '7' } as never);
    expect(seen).toEqual([{ url: '/v2/team/members/7', method: 'GET' }]);
  });

  test('POST still sends a JSON body', async () => {
    const { fetch: send, seen } = fake();
    await client.createClient({ baseUrl: '', fetch: send }).call('team.invite', { email: 'a@b.c' });
    expect(seen).toEqual([{ url: '/v2/team/invitations', method: 'POST', body: '{"email":"a@b.c"}' }]);
  });

  test('a path blank refuses a value that would change which address is called', async () => {
    const { fetch: send, seen } = fake();
    const api = client.createClient({ baseUrl: 'https://api', fetch: send });
    for (const id of ['..', '.', '', '../../admin', 'a/../b', './a', 'a/..', '..\\admin', '..;', '..;/admin', 'a/.;x=1/b']) {
      await expect(api.call('member.remove' as never, { id } as never)).rejects.toThrow('would change which address');
    }
    await expect(api.call('member.remove' as never, { id: { x: 1 } } as never)).rejects.toThrow('string or a number');
    await api.call('member.find' as never, { id: '..a' } as never);
    await api.call('member.find' as never, { id: 'a/b..c' } as never);
    await api.call('member.find' as never, { id: 'a;..' } as never);
    expect(seen).toEqual([{ url: 'https://api/v2/team/members/..a', method: 'GET' }, { url: 'https://api/v2/team/members/a%2Fb..c', method: 'GET' }, { url: 'https://api/v2/team/members/a%3B..', method: 'GET' }]);
  });

  test('a missing path blank is said by name', async () => {
    const { fetch: send } = fake();
    await expect(client.createClient({ baseUrl: '', fetch: send }).call('member.find' as never, {} as never)).rejects.toThrow('needs "id"');
  });

  test('a failed call throws an ApiError that carries the status', async () => {
    const { fetch: send } = fake(404);
    const error = await client.createClient({ baseUrl: '', fetch: send }).call('plans.list').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(client.ApiError);
    expect((error as { status: number }).status).toBe(404);
    expect((error as { call: string }).call).toBe('plans.list');
  });
});

describe('rtk.ts', () => {
  test('is not written any more, whatever inregister.json says', () => {
    const paths = (definition: Definition): string[] => contractFiles(definition).map(file => file.path);
    for (const rtk of [undefined, false, true]) expect(paths(withCalls({ rtk }))).not.toContain('contract/rtk.ts');
  });

  test('the sample no longer asks for it', () => {
    expect(SAMPLE.manifest.rtk).toBeUndefined();
  });
});
