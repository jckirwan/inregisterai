import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkContract } from '../../check/src/contract.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { readHandCall } from '../src/contract.ts';
import { draftDefinition } from '../src/draft-definition.ts';
import { parseFindings } from '../src/findings.ts';

const made: string[] = [];
afterAll(() => { for (const f of made) rmSync(f, { recursive: true, force: true }); });
const temp = (): string => { const d = mkdtempSync(join(tmpdir(), 'api-draft-')); made.push(d); return d; };

interface Row { file: string; line: number; what: string }
function draft(files: Record<string, string>, findings: Row[] = []) {
  const project = temp();
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(project, name)), { recursive: true });
    writeFileSync(join(project, name), text);
  }
  const file = parseFindings(JSON.stringify({ formatVersion: 1, findings: findings.map(f => ({ kind: 'hand-written-call', instead: 'x', ...f })) }));
  const out = join(temp(), 'draft');
  const result = draftDefinition(file, { project, out });
  const calls = JSON.parse(readFileSync(join(out, 'contract', 'calls.json'), 'utf8')) as Record<string, { backend: { method: string; path: string }; takes?: Record<string, string> }>;
  const written = ['contract/calls.json', 'TODO.md', 'todo.json'].map(f => readFileSync(join(out, f), 'utf8')).join('\n');
  const items = result.todo.filter(t => t.code === 'api');
  const item = (recipe: string) => items.find(t => t.recipe === recipe);
  const said = (recipe: string): string => (item(recipe)?.findings ?? []).map(f => `${f.file}:${f.line} ${f.what}`).join('\n');
  const paths = Object.values(calls).map(c => `${c.backend.method} ${c.backend.path}`).sort();
  return { out, result, calls, written, items, item, said, paths };
}

describe('axios instances', () => {
  const d = draft({
    'src/http.ts': "import axios from 'axios';\nexport const http = axios.create({ baseURL: '/api', headers: { 'X-Key': 'example-secret' } });\n",
    'src/users.ts': [
      "import { http } from './http';",
      "export const list = () => http.get<User[]>('/v2/users', { params: { page: 1 } });",
      'export const one = (id: string) => http.get(`/v2/users/${id}`);',
      "export const add = (user: User) => http.post('/v2/users', { email: user.email });",
      "export const drop = (id: string) => http({ url: `/v2/users/${id}`, method: 'DELETE' });",
      "export const odd = (id: string) => http.get('/v2/users/' + id);",
      'export const any = (url: string) => http.get(url);',
      "// http.get('/v2/commented');",
    ].join('\n'),
  });
  test('writes the calls it can read, with the base and what they take', () => {
    expect(d.paths).toEqual(['DELETE /api/v2/users/{id}', 'GET /api/v2/users', 'GET /api/v2/users/{id}', 'POST /api/v2/users']);
    expect(Object.values(d.calls).find(c => c.backend.path.endsWith('{id}'))?.takes).toEqual({ id: 'string' });
  });
  test('lists what it cannot, with why, and names the recipe once', () => {
    expect(d.items.map(i => i.recipe)).toEqual(['api-axios']);
    expect(d.said('api-axios')).toContain('src/users.ts:6');
    expect(d.said('api-axios')).toContain('src/users.ts:7');
    expect(d.said('api-axios')).not.toContain('src/users.ts:8');
    expect(d.said('api-axios')).toContain('headers');
    expect(d.written).not.toContain('example-secret');
    expect(readFileSync(join(d.out, 'TODO.md'), 'utf8')).toContain('recipes/api-axios');
  });
  test('the check accepts every blank in a path', () => {
    expect(checkContract(loadDefinition(d.out)).filter(p => p.code === 'IR613')).toEqual([]);
  });
});

describe('a backend at another address', () => {
  test('one address: its path is in the call, and the address is named for the client', () => {
    const d = draft({ 'src/a.ts': "import axios from 'axios';\nconst api = axios.create({ baseURL: 'https://api.example.com/v1' });\napi.get('/plans');\n" });
    expect(d.paths).toEqual(['GET /v1/plans']);
    expect(d.item('api-axios')?.fix).toContain('https://api.example.com');
  });
  test('two addresses: neither is guessed to be the site own backend', () => {
    const d = draft({ 'src/a.ts': "import axios from 'axios';\nconst a = axios.create({ baseURL: 'https://one.example.com' });\nconst b = axios.create({ baseURL: 'https://two.example.com' });\na.get('/a');\nb.get('/b');\n" });
    expect(d.paths).toEqual([]);
    expect(d.said('api-axios')).toContain('more than one');
  });
});

describe('RTK Query, thunks and query functions', () => {
  const d = draft({
    'src/api.ts': [
      "import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';",
      "export const api = createApi({ baseQuery: fetchBaseQuery({ baseUrl: '/api' }), endpoints: b => ({",
      '  getPlan: b.query({ query: (id: string) => `/plans/${id}` }),',
      "  odd: b.query({ query: (id: string) => '/plans/' + id }),",
      '  own: b.query({ queryFn: () => ({ data: 1 }) }),',
      '}) });',
    ].join('\n'),
    'src/thunks.ts': "import { createAsyncThunk } from '@reduxjs/toolkit';\nimport { ofetch } from 'ofetch';\nexport const load = createAsyncThunk('x', () => ofetch('/v2/x', { method: 'post' }));\n",
    'src/hooks.tsx': "import { useQuery } from '@tanstack/react-query';\nimport useSWR from 'swr';\nexport const a = () => useSWR('/api/me', fetcher);\n",
  });
  test('each tool is named once', () => expect(d.items.map(i => i.recipe).sort()).toEqual(['api-query-functions', 'api-redux', 'api-rtk-query']));
  test('certain endpoints and calls are written, others listed', () => {
    expect(d.paths).toEqual(['GET /api/plans/{id}', 'POST /v2/x']);
    expect(d.said('api-rtk-query')).toContain('src/api.ts:4');
    expect(d.said('api-rtk-query')).toContain('src/api.ts:5');
    expect(d.said('api-query-functions')).toContain('src/hooks.tsx:3');
  });
});

describe('GraphQL', () => {
  const d = draft(
    {
      'src/q.ts': [
        "import { gql, useQuery } from '@apollo/client';",
        'export const PLANS = gql`',
        '  # mutation Commented { a }',
        '  query Plans($team: ID!, $sizes: [Int!] = [1]) { plans(team: $team, query: "x") { id } }',
        '  mutation Invite($email: String!) { invite(email: $email) { ok } }',
        '  subscription Seen { seen { id } }',
        '  ${FIELDS}',
        '`;',
      ].join('\n'),
      'src/raw.ts': "fetch('/graphql', { method: 'POST', body });\n",
    },
    [{ file: 'src/raw.ts', line: 1, what: 'A backend call written by hand with fetch: POST /graphql.' }],
  );
  test('operations are listed as reads and writes, not written as calls', () => {
    expect(d.paths).toEqual([]);
    expect(d.items.map(i => i.recipe)).toEqual(['api-apollo']);
    expect(d.said('api-apollo')).toContain('Read Plans(team: ID!, sizes: [Int!])');
    expect(d.said('api-apollo')).toContain('Write Invite(email: String!)');
    expect(d.said('api-apollo')).toContain('Seen is a subscription');
    expect(d.said('api-apollo')).not.toContain('Commented');
  });
  test('without Apollo it is api-graphql', () => {
    const other = draft({ 'src/a.ts': "import { request } from 'graphql-request';\n", 'src/q.graphql': 'query Me { me { id } }\n' });
    expect(other.items.map(i => i.recipe)).toEqual(['api-graphql']);
    expect(other.said('api-graphql')).toContain('Read Me()');
  });
});

describe('Vue, Laravel, WordPress and sign-in', () => {
  const d = draft({
    'src/store.ts': "import { defineStore } from 'pinia';\nexport const useS = defineStore('s', { actions: { load() { return $fetch('/api/s'); } } });\n",
    'src/A.vue': "<template><p>http.get('/no')</p></template>\n<script setup>\nimport { router } from '@inertiajs/vue3';\nawait fetch('/sanctum/csrf-cookie');\n</script>\n",
    'src/wp.ts': "import apiFetch from '@wordpress/api-fetch';\napiFetch({ path: '/wp/v2/posts' });\n",
    'src/auth.ts': "import { PublicClientApplication } from '@azure/msal-browser';\nimport { signIn } from 'next-auth/react';\nimport saml from '@node-saml/passport-saml';\n",
  });
  test('each is named with its recipe', () => {
    expect(d.items.map(i => i.recipe).sort()).toEqual(['api-laravel', 'api-query-functions', 'api-vue', 'api-wordpress', 'sign-in-oidc', 'sign-in-saml']);
    expect(d.paths).toEqual(['GET /api/s', 'GET /wp-json/wp/v2/posts']);
  });
});

describe('Laravel, a composer package', () => {
  test('is seen by composer.json beside the folder or above it, and nothing else in that file is read into the draft', () => {
    const composer = JSON.stringify({ require: { 'laravel/framework': '^12.0' }, description: 'example-secret' });
    const d = draft({ 'composer.json': composer, 'src/a.ts': 'export const a = 1;\n' });
    expect(d.items.map(i => i.recipe)).toEqual(['api-laravel']);
    expect(d.written).not.toContain('example-secret');
    const above = temp();
    mkdirSync(join(above, 'resources'));
    writeFileSync(join(above, 'composer.json'), composer);
    writeFileSync(join(above, 'resources', 'a.js'), '');
    const result = draftDefinition(parseFindings(JSON.stringify({ formatVersion: 1, findings: [] })), { project: join(above, 'resources'), out: join(temp(), 'draft') });
    expect(result.todo.find(t => t.recipe === 'api-laravel')?.where).toEqual(['../composer.json']);
  });
  test('a composer.json that only mentions it elsewhere is not one', () => {
    const d = draft({ 'composer.json': JSON.stringify({ 'require-dev': { 'laravel/framework': '1' } }), 'vite.config.ts': "import laravel from 'laravel-vite-plugin';\n" });
    expect(d.said('api-laravel')).not.toContain('composer.json');
    expect(d.said('api-laravel')).toContain("Laravel's Vite plugin");
  });
});

describe('hostile source', () => {
  const secretPath = 'T0AAAA1111/B0BBBB2222/abcdEFGH1234ijklMNOP5678';
  const d = draft(
    {
      'src/a.ts': [
        "import axios from 'axios';",
        "const a = axios.create({ baseURL: 'https://someone:example-secret@example.com' });",
        "a.get('/one');",
        `axios.create().get('/hooks/${secretPath}');`,
        "const b = axios.create();",
        `b.post('/hooks/${secretPath}');`,
        "b.get('/x?token=example-secret');",
        "b.get('/x\\n# Injected');",
        "b.get(`/y/${a ? '# Injected' : 'b'}`);",
        "b.request({ url: '/z', method: verb, headers: { Authorization: 'Bearer example-secret' } });",
      ].join('\n'),
      'src/q.graphql': 'query A($x: String = "example-secret") { a }\n',
      'src/c.ts': "fetch('https://someone:example-secret@example.com/c');\n",
    },
    [{ file: 'src/c.ts', line: 1, what: 'A backend call written by hand with fetch: GET https://someone:example-secret@example.com/c.' }],
  );
  test('no secret and nothing unchecked reaches a written file', () => {
    expect(d.written).not.toContain('example-secret');
    expect(d.written).not.toContain('abcdEFGH1234');
    expect(d.written).not.toContain('someone:');
    expect(d.written).not.toContain('Injected');
    expect(d.paths).toEqual(['GET /x', 'GET https://example.com/c']);
  });
});

describe('a key that is part of a path', () => {
  const HYPHENS = 'not-a-real-key-000000000000';
  const UUID = '00000000-0000-0000-0000-00000000000a';
  const d = draft(
    {
      'src/a.ts': `fetch('https://example.com/hooks/${HYPHENS}/send');\nfetch('/reset/${UUID}');\nfetch('/posts/my-first-post-2024');\n`,
      'src/b.ts': `import axios from 'axios';\nconst a = axios.create();\na.get('/hooks/${UUID}');\n`,
    },
    [
      { file: 'src/a.ts', line: 1, what: `A backend call written by hand with fetch: GET https://example.com/hooks/${HYPHENS}/send.` },
      { file: 'src/a.ts', line: 2, what: `A backend call written by hand with fetch: GET /reset/${UUID}.` },
      { file: 'src/a.ts', line: 3, what: 'A backend call written by hand with fetch: GET /posts/my-first-post-2024.' },
    ],
  );
  test('it reaches no written file, and an ordinary slug is still drafted', () => {
    expect(d.written).not.toContain(HYPHENS);
    expect(d.written).not.toContain(UUID);
    expect(d.written).toContain('https://example.com/hooks/.../send');
    expect(d.paths).toEqual(['GET /posts/my-first-post-2024']);
  });
  test('it is taken out as the findings are read, so every list built from them is clean, keys and all', () => {
    const row = { kind: 'hand-written-call', file: 'a.ts', line: 1, instead: 'x', key: 'abc' };
    const read = (what: string) => parseFindings(JSON.stringify({ formatVersion: 1, findings: [{ ...row, what }] })).findings[0];
    expect(read(`A backend call written by hand with fetch: GET /hooks/${HYPHENS}.`)).toMatchObject({ what: 'A backend call written by hand with fetch: GET /hooks/....', key: 'abc' });
    // An older scan cut a long address short, part of the way through the key.
    expect(read('A backend call written by hand with fetch: GET https://example.com/hooks/not-a-real-key-0000...')?.what).not.toContain('not-a-real');
  });
  test('an address the scan already cut the key out of is not drafted with the dots in it', () => {
    const call = { kind: 'hand-written-call', file: 'a.ts', line: 1, what: 'A backend call written by hand with fetch: GET /hooks/.../send.', instead: 'x' } as never;
    expect(readHandCall(call)).toHaveProperty('reason');
  });
});
