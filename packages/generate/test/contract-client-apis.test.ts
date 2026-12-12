import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** The sample with a content service: an API with no backend description, a header from a secret, fixed values and a setting in the path. */
function withContentService(): Definition {
  return {
    ...SAMPLE,
    contract: {
      ...SAMPLE.contract,
      apis: {
        cms: { purpose: 'The content service.', base: { $setting: 'cms.url' }, headers: { Authorization: { $secret: 'cms.token', prefix: 'Bearer ' } } },
      },
      calls: {
        ...SAMPLE.contract.calls,
        'cms.entries': {
          purpose: 'Entries of one type.',
          backend: { method: 'GET', path: '/spaces/{space}/entries', api: 'cms' },
          headers: { 'X-Locale': { $setting: 'cms.locale' } },
          fixed: { space: { $setting: 'cms.space' }, content_type: 'post', order: '-sys.createdAt' },
          takes: { type: 'object', properties: { limit: { type: 'integer' } } },
          returns: { type: 'object', properties: { items: { type: 'array', items: { type: 'object' } } }, required: ['items'] },
        },
      },
    },
  } as unknown as Definition;
}

/** A definition with no calls at all, as a new site starts. */
function withNoCalls(): Definition {
  return { ...SAMPLE, contract: { ...SAMPLE.contract, calls: {}, apis: {}, maps: {} } } as Definition;
}

interface Client {
  createClient(options: { baseUrl: string; fetch: typeof fetch; settings?: Record<string, string>; secrets?: Record<string, string> }): { call(name: string, input?: unknown): Promise<unknown> };
}

type Seen = { url: string; headers: Record<string, string> };

function fake(): { fetch: typeof fetch; seen: Seen[] } {
  const seen: Seen[] = [];
  const send = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    seen.push({ url: String(url), headers: { ...(init?.headers as Record<string, string> | undefined) } });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  };
  return { fetch: send as typeof fetch, seen };
}

let dir = '';
let client: Client;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ir-client-apis-'));
  const path = join(dir, 'client.ts');
  writeFileSync(path, contractFiles(withContentService()).find(item => item.path === 'contract/client.ts')?.content ?? '');
  client = (await import(path)) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('a call to another API', () => {
  const settings = { 'cms.url': 'https://cms.example/', 'cms.space': 's1', 'cms.locale': 'en' };

  test('goes to the address its setting gives, with headers from settings and secrets, and its fixed values', async () => {
    const { fetch: send, seen } = fake();
    await client.createClient({ baseUrl: 'https://own', fetch: send, settings, secrets: { 'cms.token': 't0k' } }).call('cms.entries', { limit: 3 });
    expect(seen).toEqual([
      { url: 'https://cms.example/spaces/s1/entries?limit=3&content_type=post&order=-sys.createdAt', headers: { Authorization: 'Bearer t0k', 'X-Locale': 'en' } },
    ]);
  });

  test('a missing secret is said by name and never sent, and its value never appears in an error', async () => {
    const { fetch: send, seen } = fake();
    const api = client.createClient({ baseUrl: '', fetch: send, settings });
    await expect(api.call('cms.entries')).rejects.toThrow('needs the secret "cms.token" for the header "Authorization"');
    expect(seen).toEqual([]);
  });

  test("the app's own calls still go to baseUrl with no extra headers", async () => {
    const { fetch: send, seen } = fake();
    await client.createClient({ baseUrl: 'https://own', fetch: send, settings }).call('plans.list');
    expect(seen).toEqual([{ url: 'https://own/v2/pricing/plans', headers: {} }]);
  });
});

describe('names.ts', () => {
  test('lists the maps', () => {
    const names = contractFiles(withNoCalls()).find(item => item.path === 'contract/names.ts')?.content ?? '';
    expect(names).toContain('export type MapName = never;');
  });
});

describe('the generated client type-checks', () => {
  const tsc = join(ROOT, 'node_modules', '.bin', 'tsc');
  const flags = ['--noEmit', '--strict', '--noUncheckedIndexedAccess', '--exactOptionalPropertyTypes', '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'bundler', '--lib', 'ES2022,DOM', '--skipLibCheck'];

  test.each([
    ['with no calls at all', withNoCalls],
    ['with the sample calls', () => SAMPLE],
    ['with a call to another API', withContentService],
  ])('%s', (_name, make) => {
    const at = mkdtempSync(join(tmpdir(), 'ir-client-tsc-'));
    try {
      for (const file of contractFiles(make())) writeFileSync(join(at, file.path.replace('contract/', '')), file.content);
      const run = Bun.spawnSync([tsc, ...flags, join(at, 'client.ts'), join(at, 'names.ts')], { stdout: 'pipe', stderr: 'pipe' });
      expect(run.stdout.toString()).toBe('');
      expect(run.exitCode).toBe(0);
    } finally {
      rmSync(at, { recursive: true, force: true });
    }
  });
});
