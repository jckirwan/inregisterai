/**
 * Every TypeScript snippet in an API recipe's README type-checks against the real types (#237). A snippet is read out of the
 * README as it stands. What the site itself has, such as its own store or its token code, is declared here.
 */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadDefinition } from '../../../definition/src/index.ts';
import { applyOverlay } from '../../../check/src/index.ts';
import { contractFiles } from '../../../generate/src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const RECIPES = readdirSync(join(ROOT, 'recipes')).filter(name => name.startsWith('api-'));

/** The calls the snippets name, with the API `shop` public, or behind a sign-in so there is a gateway's contract. */
const definitionWith = (session: boolean) =>
  applyOverlay(loadDefinition(join(ROOT, 'definition')), {
    contract: {
      apis: { shop: { purpose: 'The shop.', base: { $setting: 'shop.url' }, ...(session ? { session: { source: 'provider', provider: 'company-id' } } : {}) } },
      calls: { 'books.one': { purpose: '.', backend: { api: 'shop', reads: true }, takes: { type: 'object', properties: { id: { type: 'string' } } }, returns: { type: 'object' } } },
    },
  }, 'test.json');

/** What a site has that a snippet uses without saying where it came from. Declared only where the snippet does not say. */
const SITE: Readonly<Record<string, string>> = {
  createClient: "import { createClient } from '../generated/contract/client.ts';",
  createContractLayer: "import { createContractLayer } from '@inregister/web';",
  client: "declare const client: ReturnType<typeof import('../generated/contract/client.ts').createClient>;",
  layer: "declare const layer: import('@inregister/web').ContractLayer;",
  baseUrl: 'declare const baseUrl: string;',
  settings: "declare const settings: { 'shop.url': string };",
  id: 'declare const id: string;',
  shopUrl: 'declare const shopUrl: string;',
  clientOf: 'declare const clientOf: (request: Request) => string;',
  subjectKey: 'declare const subjectKey: string;',
  companyId: "declare const companyId: import('@inregister/release/gateway').SessionAdapter;",
  ConnectorRequest: "import type { ConnectorRequest } from '../generated/contract/client.ts';",
  form: 'declare const form: Record<string, unknown>;',
  Book: 'interface Book { id: number; title: string }',
};

/** The same, for names that mean something else in each recipe. */
const OWN: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'api-apollo': {
    ApolloClient: "import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';",
    useQuery: "import { useQuery } from '@apollo/client/react';",
    authLink: 'declare const authLink: ApolloLink;',
    apolloLive: "import { apolloLive } from './live.ts';",
    apollo: "declare const apollo: import('@apollo/client').ApolloClient;",
    socket: "declare const socket: import('graphql-ws').Client;",
    BOOK_SUBSCRIPTION: "declare const BOOK_SUBSCRIPTION: import('@apollo/client').DocumentNode;",
    contract: "declare const contract: Omit<Parameters<typeof import('@inregister/web').createContractLayer>[0], 'client'>;",
    httpLink: 'declare const httpLink: ApolloLink;',
    BOOK_QUERY: "declare const BOOK_QUERY: import('@apollo/client').DocumentNode;",
    ADD_BOOK_MUTATION: "declare const ADD_BOOK_MUTATION: import('@apollo/client').DocumentNode;",
  },
  'api-axios': {
    axiosConnector: "import { axiosConnector } from './connector.ts';",
    api: "declare const api: import('axios').AxiosInstance;",
    shopApi: "declare const shopApi: import('axios').AxiosInstance;",
    useQuery: '',
    layer: "declare const layer: import('@inregister/web').ContractLayer;",
  },
  'api-graphql': {
    graphqlConnector: "import { graphqlConnector } from './connector.ts';",
    calls: "declare const calls: Record<string, import('./connector.ts').GraphQLCall>;",
    endpoint: 'declare const endpoint: string;',
    graphqlLive: "import { graphqlLive } from './live.ts';",
    socketUrl: 'declare const socketUrl: string;',
    GatewaySend: "import type { GatewaySend } from '@inregister/release/gateway';",
    contract: "declare const contract: Omit<Parameters<typeof import('@inregister/web').createContractLayer>[0], 'client'>;",
  },
  'api-laravel': {
    laravelConnector: '',
    axios: "import axios from 'axios';",
    pagedRows: "import { pagedRows } from './maps.ts';",
    fieldErrors: "import { fieldErrors } from './connector.ts';",
  },
  'api-query-functions': {
    functionsConnector: "import { functionsConnector } from './connector.ts';",
    contentfulClient: 'declare const contentfulClient: { getEntries(query: { content_type: string }): Promise<{ items: { sys: { id: string }; fields: { title: string; cover?: { fields: { file?: { url: string } } } } }[] }> };',
    fetchBook: 'declare function fetchBook(id: string, signal?: AbortSignal): Promise<unknown>;',
    addBook: 'declare function addBook(input: { title: string }): Promise<unknown>;',
    queryClient: "declare const queryClient: import('@tanstack/query-core').QueryClient;",
    useMutation: "declare const useMutation: <T>(options: import('@tanstack/query-core').MutationObserverOptions<unknown, Error, T>) => void;",
    renameShelf: 'declare function renameShelf(name: string): Promise<unknown>;',
  },
  'api-redux': {
    reduxApiConnector: "import { reduxApiConnector } from './connector.ts';",
    markOld: "import { markOld } from './mark-old.ts';",
    api: 'declare const api: { getBooks(options: { signal?: AbortSignal | undefined }): Promise<unknown>; addBook(input: Readonly<Record<string, unknown>>): Promise<{ data: unknown }> };',
    store: 'declare const store: { getState(): { session: { token: string } }; dispatch(action: unknown): unknown };',
    useEffect: "import { useEffect } from 'react';",
    dispatch: 'declare const dispatch: (action: unknown) => void;',
    loadBooks: "declare const loadBooks: () => { type: 'books/load' };",
    useSelector: 'declare function useSelector<T>(select: (state: unknown) => T): T;',
    selectBooks: 'declare const selectBooks: (state: unknown) => { items: unknown[]; loading: boolean; error?: string };',
    renameBook: "declare const renameBook: import('@reduxjs/toolkit').AsyncThunk<unknown, void, import('@reduxjs/toolkit').AsyncThunkConfig>;",
    configureStore: "import { configureStore } from '@reduxjs/toolkit';",
    reducer: "declare const reducer: import('@reduxjs/toolkit').Reducer;",
  },
  'api-rtk-query': {
    rtkQueryConnector: "import { rtkQueryConnector } from './connector.ts';",
    markOld: "import { markOld } from './mark-old.ts';",
    shopApi: "import { shopApi } from './shop-api.ts';",
    store: "declare const store: { dispatch: (action: never) => unknown };",
    useListBooksQuery: "declare const useListBooksQuery: () => { data?: unknown };",
    configureStore: "import { configureStore } from '@reduxjs/toolkit';",
    reducer: "declare const reducer: import('@reduxjs/toolkit').Reducer;",
  },
  'api-vue': {
    vueConnector: "import { vueConnector } from './connector.ts';",
    ofetch: "import { ofetch } from 'ofetch';",
    addYourHeaders: 'declare const addYourHeaders: () => void;',
    fetchBooks: 'declare function fetchBooks(input: Readonly<Record<string, unknown>>, signal?: AbortSignal): Promise<unknown>;',
    createApp: "import { createApp } from 'vue';",
    createPinia: "import { createPinia, defineStore } from 'pinia';",
    defineStore: "import { defineStore } from 'pinia';",
    App: "declare const App: import('vue').Component;",
    contractKey: "import { contractKey } from './use-contract.ts';",
    useQuery: "import { useQuery } from './use-contract.ts';",
    useBooks: "declare const useBooks: () => { q: string };",
    api: 'declare function api(path: string, options: { query: Record<string, string> }): Promise<never[]>;',
    contract: "declare const contract: Omit<Parameters<typeof import('@inregister/web').createContractLayer>[0], 'client'>;",
  },
  'api-wordpress': {
    wordpressConnector: "import { wordpressConnector } from './connector.ts';",
    wordpressMaps: "import { wordpressMaps } from './content.ts';",
  },
};
/** Where nothing else is said, `useQuery` is the contract's React one. */
const REACT = "import { useQuery } from '@inregister/release/react';";

/** A "before" that uses a library's React hooks, which are not installed here: typed by that library's own core. */
const BEFORE: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'api-query-functions': { useQuery: "declare const useQuery: (options: import('@tanstack/query-core').QueryObserverOptions) => { data: unknown };" },
};

const SHOP_API = `import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query';
export const shopApi = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  endpoints: build => ({
    listBooks: build.query<unknown, void>({ query: () => '/books' }),
    getBook: build.query<unknown, string>({ query: id => id }),
    addBook: build.mutation<unknown, Record<string, unknown>>({ query: body => ({ url: '/books', method: 'POST', body }) }),
    renameBook: build.mutation<unknown, void>({ query: () => '/books' }),
  }),
});
`;

const snippetsOf = (recipe: string): { code: string; kind: string }[] =>
  [...readFileSync(join(ROOT, 'recipes', recipe, 'README.md'), 'utf8').matchAll(/^```(tsx?)\n([\s\S]*?)^```/gm)].map(match => ({ kind: match[1] ?? 'ts', code: match[2] ?? '' }));

const uses = (code: string, name: string): boolean => new RegExp(`(?<![.\\w'"/-])${name}\\b(?![-'"])`).test(code.replace(/\/\/.*$/gm, '').replaceAll('...', ' '));
const says = (code: string, name: string): boolean => new RegExp(`(?:\\b(?:const|let|function|class|interface)\\s+${name}\\b|import[^;]*[{\\s,]${name}\\b[^;]*from)`).test(code);

function fileFor(recipe: string, code: string): string {
  const known = { ...SITE, useQuery: REACT, ...OWN[recipe], ...(code.startsWith('// Before') ? BEFORE[recipe] : {}) };
  const lines = [...new Set(Object.entries(known).filter(([name]) => uses(code, name) && !says(code, name)).map(([, line]) => line))];
  return `${lines.join('\n')}\n${code}\nexport {};\n`;
}

let folder = '';
let said = '';
let ended: number | null = null;
beforeAll(() => {
  // Inside the repository, so each library resolves as it does in a site's install.
  folder = mkdtempSync(join(ROOT, 'packages', 'web', '.readme-types-'));
  // The client a page makes, with `shop` public, and beside it the contract of the gateway for `shop` behind a sign-in.
  const behind = contractFiles(definitionWith(true)).filter(file => file.path === 'contract/gateway.ts');
  for (const file of [...contractFiles(definitionWith(false)), ...behind]) {
    mkdirSync(dirname(join(folder, 'generated', file.path)), { recursive: true });
    writeFileSync(join(folder, 'generated', file.path), file.content);
  }
  for (const recipe of RECIPES) {
    const at = join(folder, recipe);
    // A site keeps the recipe's files beside its code, or in a folder of the recipe's name.
    cpSync(join(ROOT, 'recipes', recipe), at, { recursive: true, filter: from => !/\.(md|json)$/.test(from) });
    cpSync(join(ROOT, 'recipes', recipe), join(at, recipe), { recursive: true, filter: from => !/\.(md|json)$/.test(from) });
    cpSync(join(folder, 'generated'), join(at, 'generated'), { recursive: true });
    writeFileSync(join(at, 'shop-api.ts'), SHOP_API);
    snippetsOf(recipe).forEach((one, index) => writeFileSync(join(at, `snippet-${index + 1}.${one.kind}`), fileFor(recipe, one.code)));
  }
  writeFileSync(
    join(folder, 'tsconfig.json'),
    JSON.stringify({
      extends: '../../../tsconfig.base.json',
      compilerOptions: { jsx: 'react-jsx', paths: { '@inregister/web': ['../src/index.ts'], '@inregister/release/core': ['../src/index.ts'], '@inregister/release/react': ['../src/adapters/react.ts'], '@inregister/release/gateway': ['../../gateway/src/index.ts'] } },
      include: ['*/snippet-*'],
    }),
  );
  const run = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(folder, 'tsconfig.json')], { stdout: 'pipe', stderr: 'pipe' });
  said = run.stdout.toString();
  ended = run.exitCode;
}, 120_000);
afterAll(() => rmSync(folder, { recursive: true, force: true }));

test.each(RECIPES)('%s: every snippet type-checks', recipe => {
  expect(snippetsOf(recipe).length).toBeGreaterThan(0);
  expect(said.split('\n').filter(line => line.includes(`/${recipe}/`))).toEqual([]);
});

test('and nothing else is wrong', () => {
  expect(said).toBe('');
  expect(ended).toBe(0);
});
