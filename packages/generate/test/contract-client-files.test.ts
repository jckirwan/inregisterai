/** A call that takes files, as the generated client sends it: as a form, to a connector, and to the gateway (0158). */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const takes = { type: 'object', properties: { job: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, cv: { type: 'file' }, more: { type: 'array', items: { type: 'file' } } }, required: ['job', 'cv'] };
const definition = {
  ...SAMPLE,
  contract: {
    ...SAMPLE.contract,
    apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
    calls: {
      'jobs.apply': { purpose: 'Applies.', backend: { method: 'POST', path: '/jobs/{job}/apply' }, takes, returns: { type: 'object' } },
      'jobs.note': { purpose: 'Notes.', backend: { method: 'POST', path: '/note' }, takes: { type: 'object', properties: { job: { type: 'string' } } }, returns: { type: 'object' } },
      'account.photo': { purpose: 'My photo.', backend: { method: 'PUT', path: '/photo', api: 'account' }, takes, returns: { type: 'object' } },
    },
  },
} as unknown as Definition;

interface Client {
  createClient(options: Readonly<Record<string, unknown>>): { call(name: string, input?: unknown): Promise<unknown> };
}
let dir = '';
let client: Client;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ir-client-files-'));
  for (const file of contractFiles(definition)) writeFileSync(join(dir, file.path.replace('contract/', '')), file.content);
  client = (await import(join(dir, 'client.ts'))) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const cv = new File(['the cv'], 'cv.pdf', { type: 'application/pdf' });
const one = new File(['1'], 'one.png', { type: 'image/png' });
const two = new File(['2'], 'two.png', { type: 'image/png' });
const input = { job: 'a 1', tags: ['x', 'y'], cv, more: [one, two] };
const recorder = () => {
  const sent: { url: string; init: RequestInit }[] = [];
  return { sent, fetch: async (url: string, init: RequestInit) => (sent.push({ url, init }), Response.json({})) };
};
const partsOf = (body: unknown): unknown[] => [...(body as FormData).entries()].map(([name, value]) => [name, typeof value === 'string' ? value : `${(value as File).name} ${(value as File).type} ${(value as File).size}`]);

test('is sent as a form, with each file as a part and no type written by hand', async () => {
  const { sent, fetch } = recorder();
  await client.createClient({ baseUrl: 'https://own', fetch }).call('jobs.apply', input);
  expect(sent[0]?.url).toBe('https://own/jobs/a%201/apply');
  expect(sent[0]?.init.headers).toBeUndefined();
  expect(partsOf(sent[0]?.init.body)).toEqual([['tags', 'x'], ['tags', 'y'], ['cv', 'cv.pdf application/pdf 6'], ['more', 'one.png image/png 1'], ['more', 'two.png image/png 1']]);
});

test('is a form with no file chosen too, and a call that takes none is JSON as before', async () => {
  const { sent, fetch } = recorder();
  const api = client.createClient({ baseUrl: 'https://own', fetch });
  await api.call('jobs.apply', { job: 'a' });
  await api.call('jobs.note', { job: 'a' });
  expect(sent[0]?.init.body).toBeInstanceOf(FormData);
  expect([sent[1]?.init.body, sent[1]?.init.headers]).toEqual(['{"job":"a"}', { 'content-type': 'application/json' }]);
});

test('gives a connector the files apart, and the form ready to send', async () => {
  const seen: Record<string, unknown>[] = [];
  await client.createClient({ baseUrl: 'https://own', connector: async (request: Record<string, unknown>) => (seen.push(request), {}) }).call('jobs.apply', input);
  expect(seen[0]?.['input']).toEqual({ job: 'a 1', tags: ['x', 'y'] });
  expect(seen[0]?.['files']).toEqual({ cv, more: [one, two] });
  expect(partsOf(seen[0]?.['form'])).toHaveLength(5);
  expect(seen[0]).not.toHaveProperty('body');
});

test('goes to the gateway with its input in one part, and a header another site cannot add', async () => {
  const { sent, fetch } = recorder();
  await client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch }).call('account.photo', input);
  expect(sent[0]?.url).toBe('/ir-gateway/call/account.photo');
  expect(sent[0]?.init.headers).toEqual({ 'ir-files': '1' });
  expect(partsOf(sent[0]?.init.body)).toEqual([['input', '{"job":"a 1","tags":["x","y"]}'], ['files.cv', 'cv.pdf application/pdf 6'], ['files.more', 'one.png image/png 1'], ['files.more', 'two.png image/png 1']]);
});
