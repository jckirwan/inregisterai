import { toTypeScript } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { GENERATED_NOTE, type OutputFile } from './index.ts';

function union(names: readonly string[]): string {
  return names.length === 0 ? 'never' : names.map(name => JSON.stringify(name)).join(' | ');
}

/** `plans.list` becomes `plansList`. */
function endpointName(call: string): string {
  return call.replace(/[.\-_]+([a-zA-Z0-9])/g, (_whole: string, letter: string) => letter.toUpperCase());
}

/**
 * The code that carries out the contract, written out and never typed by hand.
 *
 * `names.ts` lists what exists, so a wrong name is a type error.
 * `client.ts` is a plain client any web code can use.
 * `rtk.ts` is the same contract for React, on Redux Toolkit.
 */
export function contractFiles(definition: Definition): OutputFile[] {
  const { entries, words, contract, manifest } = definition;
  const defaultWords = words[manifest.defaultLanguage] ?? {};
  const callNames = Object.keys(contract.calls);

  const names = [
    `// ${GENERATED_NOTE}`,
    '',
    '/** Every entry in the shared list. */',
    `export type EntryName = ${union(Object.keys(entries))};`,
    '/** Every page. */',
    `export type PageName = ${union(Object.values(entries).filter(card => card.level === 'page').map(card => card.name))};`,
    '/** Every shared word. */',
    `export type WordKey = ${union(Object.keys(defaultWords))};`,
    '/** Every call the contract layer offers. */',
    `export type CallName = ${union(callNames)};`,
    '/** Every named action. */',
    `export type ActionName = ${union(Object.keys(contract.actions))};`,
    '/** Every named helper. Each platform must have code for every one. */',
    `export type HelperName = ${union(Object.keys(definition.helpers))};`,
    `export type BrandId = ${union(manifest.brands)};`,
    `export type LanguageId = ${union(manifest.languages)};`,
    '',
  ].join('\n');

  const callTypes = callNames.map(name => {
    const call = contract.calls[name];
    if (call === undefined) return '';
    return `  ${JSON.stringify(name)}: {\n    takes: ${call.takes === undefined ? 'undefined' : toTypeScript(call.takes, '    ')};\n    returns: ${toTypeScript(call.returns, '    ')};\n  };`;
  });
  const callTable = callNames.map(name => {
    const call = contract.calls[name];
    return `  ${JSON.stringify(name)}: { method: ${JSON.stringify(call?.backend.method)}, path: ${JSON.stringify(call?.backend.path)} },`;
  });

  const client = [
    `// ${GENERATED_NOTE}`,
    '',
    '/** What each call takes and gives back. */',
    'export interface Calls {',
    ...callTypes,
    '}',
    '',
    '/** Where each call goes on the backend. Screens never see this. They only know the name. */',
    'export const CALLS = {',
    ...callTable,
    '} as const satisfies Record<keyof Calls, { method: string; path: string }>;',
    '',
    'export interface ClientOptions {',
    '  readonly baseUrl: string;',
    '  readonly fetch?: typeof fetch;',
    '}',
    '',
    '/** The one doorway to the backend. */',
    'export function createClient(options: ClientOptions) {',
    '  const send = options.fetch ?? fetch;',
    '  return {',
    '    async call<K extends keyof Calls>(name: K, input?: Calls[K]["takes"], init?: { signal?: AbortSignal }): Promise<Calls[K]["returns"]> {',
    '      const target = CALLS[name];',
    '      const response = await send(`${options.baseUrl}${target.path}`, {',
    '        method: target.method,',
    '        ...(input === undefined ? {} : { body: JSON.stringify(input), headers: { "content-type": "application/json" } }),',
    '        ...(init?.signal === undefined ? {} : { signal: init.signal }),',
    '      });',
    '      if (!response.ok) throw new Error(`The call "${String(name)}" failed with status ${response.status}.`);',
    '      return (await response.json()) as Calls[K]["returns"];',
    '    },',
    '  };',
    '}',
    '',
  ].join('\n');

  const endpoints = callNames.map(name => {
    const call = contract.calls[name];
    if (call === undefined) return '';
    const kind = call.backend.method === 'GET' ? 'query' : 'mutation';
    const takes = call.takes === undefined ? 'void' : `Calls[${JSON.stringify(name)}]["takes"]`;
    const request =
      call.takes === undefined
        ? `() => ({ url: ${JSON.stringify(call.backend.path)}, method: ${JSON.stringify(call.backend.method)} })`
        : `body => ({ url: ${JSON.stringify(call.backend.path)}, method: ${JSON.stringify(call.backend.method)}, body })`;
    return `      ${endpointName(name)}: build.${kind}<Calls[${JSON.stringify(name)}]["returns"], ${takes}>({ query: ${request} }),`;
  });
  const rtk = [
    `// ${GENERATED_NOTE}`,
    "import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';",
    "import type { Calls } from './client.ts';",
    '',
    '/** The contract layer for React, on Redux Toolkit. One instance per app. */',
    'export function createContractApi(baseUrl: string) {',
    '  return createApi({',
    "    reducerPath: 'contract',",
    '    baseQuery: fetchBaseQuery({ baseUrl }),',
    '    endpoints: build => ({',
    ...endpoints,
    '    }),',
    '  });',
    '}',
    '',
    '/** The endpoint that carries out each call, by the name of the call. */',
    'export const ENDPOINT_FOR = {',
    ...callNames.map(name => `  ${JSON.stringify(name)}: ${JSON.stringify(endpointName(name))},`),
    '} as const satisfies Record<keyof Calls, string>;',
    '',
  ].join('\n');

  return [
    { path: 'contract/names.ts', content: names },
    { path: 'contract/client.ts', content: client },
    { path: 'contract/rtk.ts', content: rtk },
  ];
}
