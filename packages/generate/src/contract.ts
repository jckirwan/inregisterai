import { toTypeScript } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { GENERATED_NOTE, type OutputFile } from './index.ts';

function union(names: readonly string[]): string {
  return names.length === 0 ? 'never' : names.map(name => JSON.stringify(name)).join(' | ');
}

/** Every setting and secret the contract's calls and APIs name, so a site that forgets one gets a type error, not a failed call. */
export function providedNames(definition: Definition): { settings: string[]; secrets: string[] } {
  const settings = new Set<string>();
  const secrets = new Set<string>();
  const add = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const record = value as Record<string, unknown>;
    if (typeof record['$setting'] === 'string') settings.add(record['$setting']);
    if (typeof record['$secret'] === 'string') secrets.add(record['$secret']);
  };
  for (const api of Object.values(definition.contract.apis ?? {})) {
    add(api.base);
    for (const value of Object.values(api.headers ?? {})) add(value);
  }
  for (const call of Object.values(definition.contract.calls)) {
    for (const value of Object.values(call.headers ?? {})) add(value);
    for (const value of Object.values(call.fixed ?? {})) add(value);
  }
  return { settings: [...settings].sort(), secrets: [...secrets].sort() };
}

/**
 * The code that carries out the contract, written out and never typed by hand.
 *
 * `names.ts` lists what exists, so a wrong name is a type error.
 * `client.ts` is a plain client any web code can use.
 * There is no Redux Toolkit client any more: one cache in the web core holds every answer, and an adapter reads it (0023).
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
    '/** Every registered map from an answer to the shape a block draws. */',
    `export type MapName = ${union(Object.keys(contract.maps ?? {}))};`,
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
  // Only what the client needs to make the request. Settings and secrets are named here and given by the site.
  const callTable = callNames.map(name => {
    const call = contract.calls[name];
    const target = {
      method: call?.backend.method,
      path: call?.backend.path,
      ...(call?.backend.api === undefined ? {} : { api: call.backend.api }),
      ...(call?.headers === undefined ? {} : { headers: call.headers }),
      ...(call?.fixed === undefined ? {} : { fixed: call.fixed }),
    };
    return `  ${JSON.stringify(name)}: ${JSON.stringify(target)},`;
  });
  const apis = contract.apis ?? {};
  const apiTable = Object.entries(apis).map(([name, api]) => `  ${JSON.stringify(name)}: ${JSON.stringify({ base: api.base, ...(api.headers === undefined ? {} : { headers: api.headers }) })},`);
  const provided = providedNames(definition);

  const client = [
    `// ${GENERATED_NOTE}`,
    '',
    '/** What each call takes and gives back. */',
    'export interface Calls {',
    ...callTypes,
    '}',
    '',
    `/** The settings the site gives when it makes the client: values anyone may see, such as an address. */`,
    `export type SettingName = ${union(provided.settings)};`,
    `/** The secrets the site gives when it makes the client. They go only in headers, and are never written in the definition. */`,
    `export type SecretName = ${union(provided.secrets)};`,
    `/** The APIs other than the app's own backend. */`,
    `export type ApiName = ${union(Object.keys(apis))};`,
    '',
    '/** A value the site gives, by name. */',
    'type Provided = { readonly $setting: string; readonly prefix?: string } | { readonly $secret: string; readonly prefix?: string };',
    '',
    '/** Where one call goes and what it always sends. */',
    'interface CallTarget {',
    '  readonly method: string;',
    '  readonly path: string;',
    '  readonly api?: string;',
    '  readonly headers?: Readonly<Record<string, Provided>>;',
    '  readonly fixed?: Readonly<Record<string, unknown>>;',
    '}',
    '',
    '/** Where each call goes on the backend. Screens never see this. They only know the name. */',
    // Typed by its keys, not by its value, so an empty contract still type-checks: `{}[K]` has no `path`.
    'export const CALLS: { readonly [K in keyof Calls]: CallTarget } = {',
    ...callTable,
    '};',
    '',
    '/** The other APIs: where each is, and the headers every call to it sends. */',
    'export const APIS: Readonly<Record<string, { readonly base: Provided; readonly headers?: Readonly<Record<string, Provided>> }>> = {',
    ...apiTable,
    '};',
    '',
    '/** A call the backend answered with a status that is not a success. `status` is the HTTP status. */',
    'export class ApiError extends Error {',
    '  readonly call: string;',
    '  readonly status: number;',
    '  constructor(call: string, status: number) {',
    '    super(`The call "${call}" failed with status ${status}.`);',
    "    this.name = 'ApiError';",
    '    this.call = call;',
    '    this.status = status;',
    '  }',
    '}',
    '',
    '/** What the site gives when it makes the client. A value is looked up only when a call needs it. */',
    'export interface Provide {',
    '  readonly settings?: Readonly<Partial<Record<SettingName, string>>>;',
    '  readonly secrets?: Readonly<Partial<Record<SecretName, string>>>;',
    '}',
    '',
    '/** The value of a setting or a secret, with its prefix. A missing one is said by name, never by value. */',
    'function provide(call: string, what: string, value: Provided, given: Provide): string {',
    "  const secret = '$secret' in value;",
    '  const name = secret ? (value as { $secret: string }).$secret : (value as { $setting: string }).$setting;',
    '  const from = (secret ? given.secrets : given.settings) as Readonly<Record<string, string | undefined>> | undefined;',
    '  const found = from !== undefined && Object.hasOwn(from, name) ? from[name] : undefined;',
    '  if (found === undefined) throw new Error(`The call "${call}" needs the ${secret ? "secret" : "setting"} "${name}" for ${what}. Give it when the site makes the client.`);',
    "  return `${value.prefix ?? ''}${found}`;",
    '}',
    '',
    '/** GET, HEAD and DELETE carry what a call takes in the address. The others carry it as a JSON body. */',
    "const IN_THE_ADDRESS = new Set(['GET', 'HEAD', 'DELETE']);",
    '',
    '/**',
    ' * The address, method, headers and body for one call. A `{blank}` in the path is filled from the field of the same name,',
    ' * and that field is not sent again. Fixed values are added to what the caller gave. Anything left goes in the query',
    ' * string or the body, by method. A call to another API goes to the address its setting gives.',
    ' */',
    'export function buildRequest<K extends keyof Calls>(name: K, input?: Calls[K]["takes"], given: Provide = {}): { url: string; method: string; headers: Record<string, string>; body?: string } {',
    '  const target: CallTarget = CALLS[name];',
    '  const call = String(name);',
    '  const fixed = Object.fromEntries(Object.entries(target.fixed ?? {}).map(([field, value]) => [field, typeof value === "object" && value !== null && "$setting" in value ? provide(call, `the fixed value "${field}"`, value as Provided, given) : value]));',
    '  const rest: Record<string, unknown> = { ...(input as Record<string, unknown> | undefined), ...fixed };',
    '  const api = target.api === undefined ? undefined : APIS[target.api];',
    '  if (target.api !== undefined && api === undefined) throw new Error(`The call "${call}" goes to the API "${target.api}", which the contract does not have.`);',
    '  const base = api === undefined ? "" : provide(call, `the address of "${target.api ?? ""}"`, api.base, given).replace(/\\/+$/, "");',
    '  const headers: Record<string, string> = {};',
    '  for (const [header, value] of Object.entries({ ...api?.headers, ...target.headers })) headers[header] = provide(call, `the header "${header}"`, value, given);',
    '  const path = target.path.replace(/\\{([^}]*)\\}/g, (_blank: string, field: string) => {',
    '    const value = rest[field];',
    '    if (value === undefined || value === null) throw new Error(`The call "${call}" needs "${field}" to fill its path ${target.path}.`);',
    '    if (typeof value !== "string" && typeof value !== "number") throw new Error(`The call "${call}" fills "${field}" in its path, so "${field}" must be a string or a number.`);',
    '    const text = String(value);',
    '    if (text === "" || text === "." || text === "..") throw new Error(`The call "${call}" cannot put "${text}" in its path: it would change which address is called.`);',
    '    delete rest[field];',
    '    return encodeURIComponent(text);',
    '  });',
    '  const left = Object.entries(rest).filter(([, value]) => value !== undefined);',
    '  if (left.length === 0) return { url: `${base}${path}`, method: target.method, headers };',
    '  if (!IN_THE_ADDRESS.has(target.method)) return { url: `${base}${path}`, method: target.method, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(left)) };',
    '  const query = new URLSearchParams();',
    '  for (const [field, value] of left) {',
    '    if (value === null) continue;',
    '    for (const one of Array.isArray(value) ? value : [value]) query.append(field, typeof one === "object" && one !== null ? JSON.stringify(one) : String(one));',
    '  }',
    '  const text = query.toString();',
    '  return { url: text === "" ? `${base}${path}` : `${base}${path}?${text}`, method: target.method, headers };',
    '}',
    '',
    'export interface ClientOptions extends Provide {',
    "  /** Where the app's own backend is. Calls to another API go to the address its setting gives. */",
    '  readonly baseUrl: string;',
    '  readonly fetch?: typeof fetch;',
    '}',
    '',
    '/** The one doorway to the backend. */',
    'export function createClient(options: ClientOptions) {',
    '  const send = options.fetch ?? fetch;',
    '  return {',
    '    async call<K extends keyof Calls>(name: K, input?: Calls[K]["takes"], init?: { signal?: AbortSignal }): Promise<Calls[K]["returns"]> {',
    '      const request = buildRequest(name, input, options);',
    '      const own = CALLS[name].api === undefined;',
    '      const response = await send(`${own ? options.baseUrl : ""}${request.url}`, {',
    '        method: request.method,',
    '        ...(Object.keys(request.headers).length === 0 ? {} : { headers: request.headers }),',
    '        ...(request.body === undefined ? {} : { body: request.body }),',
    '        ...(init?.signal === undefined ? {} : { signal: init.signal }),',
    '      });',
    '      if (!response.ok) throw new ApiError(String(name), response.status);',
    '      return (await response.json()) as Calls[K]["returns"];',
    '    },',
    '  };',
    '}',
    '',
  ].join('\n');

  return [
    { path: 'contract/names.ts', content: names },
    { path: 'contract/client.ts', content: client },
  ];
}
