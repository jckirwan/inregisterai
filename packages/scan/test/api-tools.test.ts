import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { scan } from '../src/scan.ts';
import { apiToolsIn } from '../src/api-tools.ts';
import { redactAddress } from '../src/contract.ts';
import { withKeys } from '../src/keys.ts';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => { for (const f of made) rmSync(f, { recursive: true, force: true }); });
function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'api-tools-'));
  made.push(dir);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}
const seen = (source: string, file = 'a.ts'): string[] => apiToolsIn(file, source);

describe('the tools a site reaches its backend with', () => {
  test.each([
    ["import { createApi } from '@reduxjs/toolkit/query/react';", 'RTK Query'],
    ["import {\n  createAsyncThunk,\n} from '@reduxjs/toolkit';", 'Redux thunks'],
    ["import { useQuery } from '@apollo/client/react';", 'Apollo Client'],
    ["import { useQuery } from 'urql';", 'urql'],
    ["import { request } from 'graphql-request';", 'graphql-request'],
    ["import axios from 'axios';", 'axios'],
    ["import { useQuery } from '@tanstack/react-query';", 'TanStack Query'],
    ["import useSWR from 'swr';", 'SWR'],
    ["const x = await $fetch('/api/a');", 'ofetch'],
    ["import { defineStore } from 'pinia';\nconst s = () => fetch('/a');", 'Pinia'],
    ["import { router } from '@inertiajs/react';", 'Inertia'],
    ["import laravel from 'laravel-vite-plugin';", 'Laravel'],
    ["await fetch('/sanctum/csrf-cookie');", 'Laravel Sanctum'],
    ["import apiFetch from '@wordpress/api-fetch';", 'the WordPress REST API'],
    ["fetch('https://example.com/wp-json/wp/v2/posts');", 'the WordPress REST API'],
    ["fetch('/index.php?rest_route=/wp/v2/posts');", 'the WordPress REST API'],
    ["const WPAPI = require('wpapi');", 'the WordPress REST API'],
    ["import { PublicClientApplication } from '@azure/msal-browser';", 'MSAL'],
    ["import { signIn } from 'next-auth/react';", 'next-auth'],
    ["const S = require('passport-saml');", 'passport-saml'],
    ["import { UserManager } from 'oidc-client-ts';", 'oidc-client-ts'],
  ])('%s', (source, tool) => expect(seen(source)).toContain(tool));

  test('comments, type imports and words in a string name nothing', () => {
    expect(seen("// import axios from 'axios';\n/* import x from 'swr' */\nimport type { AxiosError } from 'axios';\nconst s = \"import axios from 'axios'\";")).toEqual([]);
    expect(seen("import { defineStore } from 'pinia';")).toEqual([]);
  });
  test('the script of a Vue file is read, and its template is not', () => {
    expect(seen("<template><p>import x from 'swr'</p></template>\n<script setup>\n// import y from 'urql'\nimport axios from 'axios';\n</script>", 'a.vue')).toEqual(['axios']);
  });
  test('a scan lists them once each, and leaves the field out when there are none', () => {
    const dir = project({ 'a.ts': "import axios from 'axios';\n", 'b.ts': "import axios from 'axios';\nimport useSWR from 'swr';\n" });
    expect(scan(dir, []).apiTools).toEqual(['axios', 'SWR']);
    expect('apiTools' in scan(project({ 'a.ts': "fetch('/a');\n" }), [])).toBe(false);
  });
  test('the command line says them in one line, in text, markdown and JSON', () => {
    const dir = project({ 'a.ts': "import axios from 'axios';\n" });
    const run = Bun.spawnSync(['bun', CLI, dir], { cwd: project({}) });
    expect(run.stdout.toString()).toContain('Ways of reaching a backend seen: axios.');
    const json = Bun.spawnSync(['bun', CLI, dir, '--json']);
    expect(JSON.parse(json.stdout.toString()).apiTools).toEqual(['axios']);
  });
  test('Laravel is seen by composer.json in the folder or above, by its require names alone', () => {
    const composer = JSON.stringify({ require: { 'laravel/framework': '^12.0' } });
    expect(scan(project({ 'composer.json': composer }), []).apiTools).toEqual(['Laravel']);
    expect(scan(join(project({ 'composer.json': composer, 'resources/a.js': '' }), 'resources'), []).apiTools).toEqual(['Laravel']);
    expect(scan(project({ 'composer.json': '{ "require-dev": { "laravel/framework": "1" } }' }), []).apiTools).toBeUndefined();
  });
  test('a Vue file has its calls read', () => {
    const dir = project({ 'a.vue': "<script setup>\nconst a = await fetch('/v2/a');\n</script>\n<template><div /></template>\n" });
    expect(scan(dir, []).counts['hand-written-call']).toBe(1);
  });
  test('a name, a password or a key in an address is never written out', () => {
    const dir = project({ 'a.ts': "fetch('https://someone:example-secret@example.com/a?api_key=example-secret&page=2');\n" });
    const out = JSON.stringify(scan(dir, []));
    expect(out).not.toContain('example-secret');
    expect(out).not.toContain('someone:');
    expect(out).toContain('https://example.com/a');
  });
});

describe('a key that is part of a path', () => {
  const PARTS = ['not-a-real-key-000000000000', '00000000-0000-0000-0000-00000000000a', 'notARealKey0000000000000'];
  const ORDINARY = ['/posts/my-first-post-2024', '/users/12345678901234567890', '/a/internationalisation-and-localisation', '/v2/organisation-members/${userAccount2Identifier}'];

  test.each(PARTS)('%s is written as ...', part => {
    expect(redactAddress(`https://example.com/hooks/${part}/send?page=2`)).toBe('https://example.com/hooks/.../send?page=...');
    expect(redactAddress(`/hooks/${part}`)).toBe('/hooks/...');
  });
  test.each(ORDINARY)('%s is left as it is', path => expect(redactAddress(path)).toBe(path));
  test('a query keeps its names and none of its values', () => {
    expect(redactAddress('/a?access=example-secret&credential=example-secret&page=2#tab=example-secret')).toBe('/a?access=...&credential=...&page=...#tab=...');
  });
  test('a long host is not a part of the path', () => expect(redactAddress('https://build-0000-example-host-a1b2c3.example.com/a')).toBe('https://build-0000-example-host-a1b2c3.example.com/a'));
  test('no output of a scan holds it, and the key of the finding is made from the line, not the sentence', () => {
    const dir = project({ 'a.ts': `fetch('https://example.com/hooks/${PARTS[0]}');\n` });
    const found = scan(dir, []).findings;
    expect(JSON.stringify(found)).not.toContain(PARTS[0]!);
    expect(found[0]?.what).toContain('https://example.com/hooks/...');
    expect(withKeys(dir, found, '1')[0]?.key).toBe(withKeys(dir, [{ ...found[0]!, what: 'another sentence' }], '1')[0]?.key);
    const out = project({});
    const run = Bun.spawnSync(['bun', CLI, dir], { cwd: out });
    const written = ['findings.json', 'findings.md', 'index.html'].map(f => readFileSync(join(out, 'drift-scan', f), 'utf8')).join('') + run.stdout.toString();
    expect(written).not.toContain(PARTS[0]!);
  });
});
