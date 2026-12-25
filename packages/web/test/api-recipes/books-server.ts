/**
 * A small local backend and the plain generated client of a small contract, so a recipe's answers can be held against what
 * the contract's own client gets.
 */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../../../generate/src/contract.ts';
import type { ConnectorRequest } from '../../src/contract/connector.ts';

export const CALLS = {
  'books.list': { purpose: 'Books.', backend: { method: 'GET', path: '/books' }, takes: { 'q?': 'string', 'tag?': ['string'] }, returns: { query: 'string', token: 'string', from: 'string' } },
  'books.get': { purpose: 'One book.', backend: { method: 'GET', path: '/books/{id}' }, takes: { id: 'string' }, returns: { id: 'string' } },
  'books.add': { purpose: 'Adds a book.', backend: { method: 'POST', path: '/books' }, takes: { title: 'string' }, returns: { title: 'string' } },
  'books.refused': { purpose: 'Refused.', backend: { method: 'GET', path: '/refused/{status}' }, takes: { status: 'integer' }, returns: { ok: 'boolean' } },
  'books.slow': { purpose: 'Never answers in time.', backend: { method: 'GET', path: '/slow' }, returns: { ok: 'boolean' } },
};

export interface Seen {
  readonly method: string;
  /** The path and query as they arrived. */
  readonly target: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export function startBooks() {
  const seen: Seen[] = [];
  let aborted = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({ method: request.method, target: url.pathname + url.search, headers: Object.fromEntries(request.headers), body });
      const path = url.pathname.replace(/^\/api/, '');
      if (path === '/slow') {
        await new Promise<void>(done => {
          const timer = setTimeout(done, 2000);
          request.signal.addEventListener('abort', () => {
            aborted += 1;
            clearTimeout(timer);
            done();
          });
        });
        return Response.json({ ok: true });
      }
      if (path.startsWith('/refused/')) return Response.json({ message: 'no' }, { status: Number(path.slice('/refused/'.length)) });
      if (path === '/books' && request.method === 'POST') return Response.json(JSON.parse(body) as unknown);
      if (path === '/books') return Response.json({ query: url.search, token: request.headers.get('authorization') ?? '', from: url.pathname });
      return Response.json({ id: decodeURIComponent(path.slice('/books/'.length)) });
    },
  });
  return { url: `http://localhost:${server.port}`, seen, aborts: () => aborted, stop: () => server.stop(true) };
}

interface Built {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body?: string;
}

interface Plain {
  buildRequest(name: string, input?: unknown): Built;
  createClient(options: { baseUrl: string }): { call(name: string, input?: unknown): Promise<unknown> };
}

/** The client the generator writes for these calls, and the request it would hand a connector. */
export async function plainClient(baseUrl: string) {
  const definition = { entries: {}, words: {}, helpers: {}, contract: { calls: CALLS, actions: {} }, manifest: { defaultLanguage: 'en', languages: ['en'], brands: ['a'] } } as unknown as Definition;
  const source = contractFiles(definition).find(file => file.path === 'contract/client.ts')?.content ?? '';
  const file = join(mkdtempSync(join(tmpdir(), 'ir-recipe-')), 'client.ts');
  writeFileSync(file, source);
  const plain = (await import(file)) as Plain;
  return {
    client: plain.createClient({ baseUrl }),
    request(name: keyof typeof CALLS, input: Record<string, unknown> = {}, signal?: AbortSignal): ConnectorRequest {
      const built = plain.buildRequest(name, input);
      return { name, method: built.method, url: `${baseUrl}${built.url}`, headers: built.headers, input, ...(built.body === undefined ? {} : { body: built.body }), ...(signal === undefined ? {} : { signal }) };
    },
  };
}

/** What a promise was refused with, or a failure when it was not. */
export async function refusal(promise: Promise<unknown>): Promise<Error & { status?: number }> {
  try {
    await promise;
  } catch (error) {
    return error as Error & { status?: number };
  }
  throw new Error('It was not refused.');
}
