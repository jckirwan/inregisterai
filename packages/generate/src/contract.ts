import { fileFields, sentAs, toTypeScript } from '@inregister/definition';
import type { Api, Definition, PageCard } from '@inregister/definition';
import { GENERATED_NOTE, type OutputFile } from './index.ts';

function union(names: readonly string[]): string {
  return names.length === 0 ? 'never' : names.map(name => JSON.stringify(name)).join(' | ');
}

/** Is this API's token added by a gateway (0060)? Only when it names a session source other than `none`. */
function viaGateway(api: Api | undefined): boolean {
  return api?.session !== undefined && api.session.source !== 'none';
}

/**
 * Does the definition use the gateway or the signed-in visitor at all (0060)? When it does not, nothing new is written
 * and every call is built exactly as before.
 */
export function usesSessions(definition: Definition): boolean {
  return Object.values(definition.contract.apis ?? {}).some(viaGateway) || Object.values(definition.entries).some(card => card.level === 'page' && (card as PageCard).needs !== undefined);
}

/**
 * Every setting and secret the contract's calls and APIs name, so a site that forgets one gets a type error, not a failed call.
 * What an API whose token a gateway adds needs is given to the gateway, never to the browser, so it is not listed here.
 */
export function providedNames(definition: Definition): { settings: string[]; secrets: string[] } {
  const settings = new Set<string>();
  const secrets = new Set<string>();
  const add = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const record = value as Record<string, unknown>;
    if (typeof record['$setting'] === 'string') settings.add(record['$setting']);
    if (typeof record['$secret'] === 'string') secrets.add(record['$secret']);
  };
  const apis = definition.contract.apis ?? {};
  for (const api of Object.values(apis)) {
    if (viaGateway(api)) continue;
    add(api.base);
    for (const value of Object.values(api.headers ?? {})) add(value);
  }
  for (const call of Object.values(definition.contract.calls)) {
    if (call.backend.api !== undefined && viaGateway(apis[call.backend.api])) continue;
    for (const value of Object.values(call.headers ?? {})) add(value);
    for (const value of Object.values(call.fixed ?? {})) add(value);
  }
  return { settings: [...settings].sort(), secrets: [...secrets].sort() };
}

/**
 * The connector's types, written into the client so it stands on its own in a site. They are the ones in
 * `packages/web/src/contract/connector.ts`; a test fails when the two are not the same.
 */
const CONNECTOR_TYPES: readonly string[] = [
  '/** One call, ready to send. The path is filled in and every value the site gives is in place. */',
  'export interface ConnectorRequest {',
  "  /** The call's name in the contract, such as `books.list`. */",
  '  readonly name: string;',
  "  /** The API it goes to, or left out for the app's own backend. */",
  '  readonly api?: string;',
  "  /** For a call that names only its API, such as a GraphQL one, this is `POST`, `url` is the API's address, and `body` is the whole input. */",
  '  readonly method: string;',
  '  /** The whole address, with the query string. */',
  '  readonly url: string;',
  '  readonly headers: Readonly<Record<string, string>>;',
  '  /** The JSON body, already written out. Left out for a call that sends files. */',
  '  readonly body?: string;',
  '  /** For a call that sends files (0158): the whole body as a form, for a tool that sends it as it is. No `content-type` is in `headers`: the tool sets it from the form. */',
  '  readonly form?: FormData;',
  '  /** For a call that sends files: the files alone, by field, for a tool with its own way to send them. They are not in `input`. */',
  '  readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;',
  "  /** What the caller gave, with the call's fixed values added, before any of it went into the address or the body. */",
  '  readonly input: Readonly<Record<string, unknown>>;',
  '  readonly signal?: AbortSignal;',
  '}',
  '',
  '/** Sends one call and answers with the parsed body. A refusal is thrown as an error with a numeric `status`. */',
  'export type Connector = (request: ConnectorRequest) => Promise<unknown>;',
];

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
    '/** Every named helper: the product\'s, and the site\'s own, which are steps and need no code (0084). */',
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
  const apis = contract.apis ?? {};
  // Only what the client needs to make the request. Settings and secrets are named here and given by the site.
  const callTable = callNames.map(name => {
    const call = contract.calls[name];
    const target = {
      ...(call === undefined ? {} : sentAs(call)),
      ...(call?.backend.api === undefined ? {} : { api: call.backend.api }),
      ...(call?.headers === undefined ? {} : { headers: call.headers }),
      ...(call?.fixed === undefined ? {} : { fixed: call.fixed }),
      ...(fileFields(call?.takes).length === 0 ? {} : { files: fileFields(call?.takes) }),
      // A call whose token a gateway adds is sent to the gateway by name. Nothing else about it is needed in the browser.
      ...(call?.backend.api !== undefined && viaGateway(apis[call.backend.api]) ? { via: 'gateway' } : call !== undefined && call.backend.method === undefined ? { via: 'connector' } : {}),
    };
    return `  ${JSON.stringify(name)}: ${JSON.stringify(target)},`;
  });
  const apiTable = Object.entries(apis).filter(([, api]) => !viaGateway(api)).map(([name, api]) => `  ${JSON.stringify(name)}: ${JSON.stringify({ base: api.base, ...(api.headers === undefined ? {} : { headers: api.headers }) })},`);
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
    '/** The APIs the browser calls itself, so a site may give each its own connector. One whose token a gateway adds is not here. */',
    `export type ConnectorApiName = ${union(Object.entries(apis).filter(([, api]) => !viaGateway(api)).map(([name]) => name))};`,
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
    '  /** The fields that are files. They are sent beside the rest, never in the JSON (0158). */',
    '  readonly files?: readonly string[];',
    "  /** `gateway`: the call is sent to the site's gateway by name, which adds the token on the server (0060). `connector`: only the site's connector knows how to send it. */",
    "  readonly via?: 'gateway' | 'connector';",
    '}',
    '',
    '/** Where each call goes on the backend. Screens never see this. They only know the name. */',
    // Typed by its keys, not by its value, so an empty contract still type-checks: `{}[K]` has no `path`.
    'export const CALLS: { readonly [K in keyof Calls]: CallTarget } = {',
    ...callTable,
    '};',
    '',
    '/** The other APIs: where each is, and the headers every call to it sends. */',
    // An empty table is written `{}`, which linters ask for.
    ...((open: string) => (apiTable.length === 0 ? [`${open}};`] : [open, ...apiTable, '};']))('export const APIS: Readonly<Record<string, { readonly base: Provided; readonly headers?: Readonly<Record<string, Provided>> }>> = {'),
    '',
    `/** The APIs whose token a gateway adds. The browser sends their calls to the gateway, and never through a connector. */`,
    `const GATEWAY_APIS: ReadonlySet<string> = new Set(${JSON.stringify(Object.entries(apis).filter(([, api]) => viaGateway(api)).map(([name]) => name))});`,
    '',
    ...CONNECTOR_TYPES,
    '',
    '/** A call the backend answered with a status that is not a success. `status` is the HTTP status. */',
    'export class ApiError extends Error {',
    '  readonly call: string;',
    '  readonly status: number;',
    '  /** `options.cause` is what a connector threw, so the site can read more of a refusal than its status. */',
    '  constructor(call: string, status: number, options?: { readonly cause?: unknown }) {',
    '    super(`The call "${call}" failed with status ${status}.`);',
    '    // Set here, as the second argument of Error is newer than the ES2020 a site may compile for.',
    "    if (options !== undefined) Object.defineProperty(this, 'cause', { value: options.cause, configurable: true, writable: true });",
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
    "/** Is this the object's own key? `Object.hasOwn` is newer than the ES2020 a site may compile for. */",
    'const has = (from: object, key: string): boolean => Object.prototype.hasOwnProperty.call(from, key);',
    '',
    '/** The value of a setting or a secret, with its prefix. A missing one is said by name, never by value. */',
    'function provide(call: string, what: string, value: Provided, given: Provide): string {',
    "  const secret = '$secret' in value;",
    '  const name = secret ? (value as { $secret: string }).$secret : (value as { $setting: string }).$setting;',
    '  const from = (secret ? given.secrets : given.settings) as Readonly<Record<string, string | undefined>> | undefined;',
    '  const found = from !== undefined && has(from, name) ? from[name] : undefined;',
    '  if (found === undefined) throw new Error(`The call "${call}" needs the ${secret ? "secret" : "setting"} "${name}" for ${what}. Give it when the site makes the client.`);',
    "  return `${value.prefix ?? ''}${found}`;",
    '}',
    '',
    '/** GET, HEAD and DELETE carry what a call takes in the address. The others carry it as a JSON body. */',
    "const IN_THE_ADDRESS = new Set(['GET', 'HEAD', 'DELETE']);",
    '',
    '/** What the caller gave, with the call\'s fixed values added. */',
    'function wholeInput<K extends keyof Calls>(name: K, input: Calls[K]["takes"] | undefined, given: Provide): Record<string, unknown> {',
    '  const target: CallTarget = CALLS[name];',
    '  const fixed = Object.fromEntries(Object.entries(target.fixed ?? {}).map(([field, value]) => [field, typeof value === "object" && value !== null && "$setting" in value ? provide(String(name), `the fixed value "${field}"`, value as Provided, given) : value]));',
    '  return { ...(input as Record<string, unknown> | undefined), ...fixed };',
    '}',
    '',
    '/** The files among what the caller gave, by field, and the rest. `undefined` for a call that sends none (0158). */',
    'function apart(target: CallTarget, input: Record<string, unknown>): { readonly rest: Record<string, unknown>; readonly files?: Record<string, Blob | readonly Blob[]> } {',
    '  if (target.files === undefined) return { rest: input };',
    '  const rest = { ...input };',
    '  const files: Record<string, Blob | readonly Blob[]> = {};',
    '  for (const field of target.files) {',
    '    const value = rest[field];',
    '    if (value !== undefined && value !== null) files[field] = value as Blob | readonly Blob[];',
    '    delete rest[field];',
    '  }',
    '  return { rest, files };',
    '}',
    '',
    '/** Adds each file to a form. A file keeps its own name. */',
    'function addFiles(form: FormData, files: Readonly<Record<string, Blob | readonly Blob[]>>, prefix = ""): void {',
    '  for (const [field, given] of Object.entries(files)) for (const file of given instanceof Blob ? [given] : given) form.append(`${prefix}${field}`, file);',
    '}',
    '',
    '/** One value as text, as an address and a form carry it. */',
    'const asText = (value: unknown): string => (typeof value === "object" && value !== null ? JSON.stringify(value) : String(value));',
    '',
    '/**',
    ' * `base` with `path` after it. The call is not sent unless the path starts with one "/" and the address stays under the',
    ' * base: the same scheme and host, and under its own path. A base may be empty or relative, as on the site\'s own host.',
    ' */',
    'function under(call: string, base: string, path: string): string {',
    '  const start = /^\\/+$/.test(base) ? "" : base;',
    '  const refused = new Error(`The call "${call}" was not sent: its path would leave the address it is sent to.`);',
    '  if (path !== "" && !/^\\/(?!\\/)[^\\\\\\u0000-\\u001f\\u007f]*$/.test(path)) throw refused;',
    '  const url = `${start}${path}`;',
    '  const page = (globalThis as { location?: { href?: string } }).location?.href;',
    '  const root = page !== undefined && /^https?:/.test(page) ? page : "http://site.invalid/";',
    '  let at: URL;',
    '  let to: URL;',
    '  try {',
    '    at = new URL(start === "" ? "/" : start, root);',
    '    to = new URL(url === "" ? "/" : url, root);',
    '  } catch {',
    '    throw refused;',
    '  }',
    '  const own = at.pathname.replace(/\\/+$/, "");',
    '  const same = to.protocol === at.protocol && to.host === at.host && to.username === at.username && to.password === at.password;',
    '  if (!same || (to.pathname !== at.pathname && to.pathname !== own && !to.pathname.startsWith(`${own}/`))) throw refused;',
    '  return url;',
    '}',
    '',
    '/**',
    ' * The address, method, headers and body for one call. A `{blank}` in the path is filled from the field of the same name,',
    ' * and that field is not sent again. Fixed values are added to what the caller gave. Anything left goes in the query',
    ' * string or the body, by method. A call to another API goes to the address its setting gives. A call that takes files',
    ' * is a form in place of a JSON body: each field is a part, and each file is one (0158).',
    ' */',
    'export function buildRequest<K extends keyof Calls>(name: K, input?: Calls[K]["takes"], given: Provide = {}): { url: string; method: string; headers: Record<string, string>; body?: string; form?: FormData; files?: Readonly<Record<string, Blob | readonly Blob[]>> } {',
    '  const target: CallTarget = CALLS[name];',
    '  const call = String(name);',
    '  const { rest, files } = apart(target, wholeInput(name, input, given));',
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
    '  // A server may decode the path before it reads its steps, may take a backslash for a slash, and may drop what follows a ";" in a step.',
    '  if (path.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "/").split(/[\\\\/]/).some(step => /^\\.\\.?(?:;|%3b|$)/i.test(step))) throw new Error(`The call "${call}" cannot put a "." or ".." step in its path: it would change which address is called.`);',
    '  const address = under(call, base, path);',
    '  const left = Object.entries(rest).filter(([, value]) => value !== undefined);',
    '  if (files !== undefined) {',
    '    const form = new FormData();',
    '    for (const [field, value] of left) if (value !== null) for (const one of Array.isArray(value) ? value : [value]) form.append(field, asText(one));',
    '    addFiles(form, files);',
    '    return { url: address, method: target.method, headers, form, files };',
    '  }',
    '  if (left.length === 0) return { url: address, method: target.method, headers };',
    '  if (!IN_THE_ADDRESS.has(target.method)) return { url: address, method: target.method, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(left)) };',
    '  const query = new URLSearchParams();',
    '  for (const [field, value] of left) {',
    '    if (value === null) continue;',
    '    for (const one of Array.isArray(value) ? value : [value]) query.append(field, asText(one));',
    '  }',
    '  const text = query.toString();',
    '  return { url: text === "" ? address : `${address}?${text}`, method: target.method, headers };',
    '}',
    '',
    'export interface ClientOptions extends Provide {',
    "  /** Where the app's own backend is. Calls to another API go to the address its setting gives. */",
    '  readonly baseUrl: string;',
    '  readonly fetch?: typeof fetch;',
    '  /**',
    "   * Where the site's gateway answers, such as \"/ir-gateway\" (0060). Needed only by calls whose API names a session",
    '   * source. The browser sends them there by name, and never holds their token.',
    '   */',
    '  readonly gateway?: string;',
    "  /** Whether a gateway call carries the visitor's cookie: `same-origin` (the default) for a site's own gateway, `omit` for the registry's. */",
    '  readonly gatewayCredentials?: RequestCredentials;',
    '  /**',
    "   * The site's own way of sending the calls to the app's own backend, such as its existing request functions. Left out, they are sent with `fetch`.",
    '   * It only sends and gives back the answer. The names, the shapes and the one cache stay with the contract.',
    '   */',
    '  readonly connector?: Connector;',
    '  /** The same for the other APIs, each by its name in `contract/apis.json`. */',
    '  readonly connectors?: Readonly<Partial<Record<ConnectorApiName, Connector>>>;',
    '}',
    '',
    '/** The answer as JSON. A success with no body, such as a 204, is an empty answer. */',
    'async function answerIn(response: Response): Promise<unknown> {',
    '  const text = await response.text();',
    '  return text === "" ? {} : (JSON.parse(text) as unknown);',
    '}',
    '',
    '/** Sends a call with the connector the site gave. A refusal becomes the same ApiError the plain client throws. Anything else is passed on as it is. */',
    'async function connect(connector: Connector, request: ConnectorRequest): Promise<unknown> {',
    '  request.signal?.throwIfAborted();',
    '  try {',
    '    const answer = await connector(request);',
    '    return answer === undefined ? {} : answer;',
    '  } catch (error) {',
    '    const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;',
    '    if (typeof status === "number") throw new ApiError(request.name, status, { cause: error });',
    '    throw error;',
    '  }',
    '}',
    '',
    '/** The one doorway to the backend. */',
    'export function createClient(options: ClientOptions) {',
    '  const send = options.fetch ?? fetch;',
    '  const gateway = (path: string): string => {',
    '    if (options.gateway === undefined) throw new Error(`The site gave the client no gateway, so ${path} cannot be reached. Give "gateway" when the site makes the client.`);',
    '    return `${options.gateway.replace(/\\/+$/, "")}${path}`;',
    '  };',
    "  const credentials: RequestCredentials = options.gatewayCredentials ?? 'same-origin';",
    '  const connectors: Readonly<Record<string, Connector | undefined>> = options.connectors ?? {};',
    '  for (const api of Object.keys(connectors)) {',
    '    if (GATEWAY_APIS.has(api)) throw new Error(`The API "${api}" takes a token that only the gateway holds, so its calls cannot use a connector in the browser. Take "${api}" out of "connectors". The gateway can be given one on the server.`);',
    '    if (!has(APIS, api)) throw new Error(`"connectors" names the API "${api}", which contract/apis.json does not have. The app\'s own backend is "connector".`);',
    '  }',
    '  return {',
    '    async call<K extends keyof Calls>(name: K, input?: Calls[K]["takes"], init?: { signal?: AbortSignal }): Promise<Calls[K]["returns"]> {',
    '      const target: CallTarget = CALLS[name];',
    '      if (target.via === "gateway") {',
    '        const { rest, files } = apart(target, { ...(input as Record<string, unknown> | undefined) });',
    '        /** Files go beside the input, and "ir-files" makes a browser ask first before another site may send them. */',
    '        const body = (): RequestInit => {',
    '          if (files === undefined) return { headers: { "content-type": "application/json" }, body: JSON.stringify({ input: rest }) };',
    '          const form = new FormData();',
    '          form.append("input", JSON.stringify(rest));',
    '          addFiles(form, files, "files.");',
    '          return { headers: { "ir-files": "1" }, body: form };',
    '        };',
    '        const once = (): Promise<Response> =>',
    '          send(gateway(`/call/${encodeURIComponent(String(name))}`), {',
    '            method: "POST",',
    '            credentials,',
    '            ...body(),',
    '            ...(init?.signal === undefined ? {} : { signal: init.signal }),',
    '          });',
    '        let response = await once();',
    "        // The visitor's session was renewed a moment ago by another call: send it once more, with the cookie that call set. Only once.",
    '        if (response.status === 409 && response.headers.get("ir-retry") === "once") response = await once();',
    '        if (!response.ok) throw new ApiError(String(name), response.status);',
    '        return (await answerIn(response)) as Calls[K]["returns"];',
    '      }',
    '      const request = buildRequest(name, input, options);',
    '      const own = target.api === undefined;',
    '      // The app\'s own calls are under "baseUrl"; another API\'s are already whole.',
    '      const url = own ? under(String(name), options.baseUrl, request.url) : request.url;',
    '      const connector = target.api === undefined ? options.connector : has(connectors, target.api) ? connectors[target.api] : undefined;',
    '      if (connector === undefined && target.via === "connector") throw new Error(`The call "${String(name)}" has no method and path, so it needs a connector for the API "${target.api ?? ""}". Give it in "connectors" when the site makes the client.`);',
    '      if (connector !== undefined) {',
    '        const answer = await connect(connector, {',
    '          name: String(name),',
    '          ...(target.api === undefined ? {} : { api: target.api }),',
    '          method: request.method,',
    '          url,',
    '          headers: request.headers,',
    '          ...(request.body === undefined ? {} : { body: request.body }),',
    '          ...(request.form === undefined || request.files === undefined ? {} : { form: request.form, files: request.files }),',
    '          input: apart(target, wholeInput(name, input, options)).rest,',
    '          ...(init?.signal === undefined ? {} : { signal: init.signal }),',
    '        });',
    '        return answer as Calls[K]["returns"];',
    '      }',
    '      const response = await send(url, {',
    '        method: request.method,',
    '        ...(Object.keys(request.headers).length === 0 ? {} : { headers: request.headers }),',
    '        ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),',
    '        ...(init?.signal === undefined ? {} : { signal: init.signal }),',
    '      });',
    '      if (!response.ok) throw new ApiError(String(name), response.status);',
    '      return (await answerIn(response)) as Calls[K]["returns"];',
    '    },',
    '    /** Asks the gateway whether a visitor is signed in, and an opaque subject that is the same for one visitor. Nothing else about them. */',
    '    async session(): Promise<{ signedIn: boolean; subject?: string }> {',
    '      const response = await send(gateway("/session"), { credentials });',
    '      if (!response.ok) throw new ApiError("session", response.status);',
    '      const body = (await response.json()) as { signedIn?: unknown; subject?: unknown };',
    '      return { signedIn: body.signedIn === true, ...(typeof body.subject === "string" && /^[0-9a-f]{32}$/.test(body.subject) ? { subject: body.subject } : {}) };',
    '    },',
    '    /** Signs the visitor out at the gateway, which clears the cookie. */',
    '    async signOut(): Promise<void> {',
    '      const response = await send(gateway("/sign-out"), { method: "POST", credentials, headers: { "content-type": "application/json" }, body: "{}" });',
    '      if (!response.ok) throw new ApiError("sign-out", response.status);',
    '    },',
    '  };',
    '}',
    '',
  ].join('\n');

  return [
    { path: 'contract/names.ts', content: names },
    { path: 'contract/client.ts', content: client },
    ...(usesSessions(definition) ? [{ path: 'contract/gateway.ts', content: gatewayContract(definition) }] : []),
  ];
}

/**
 * What a site's gateway needs of the definition (0060): the calls it forwards, their APIs, the pages that need a signed-in
 * visitor and the adapters declared. Names only: no token and no setting's value. Written only when the definition uses sessions.
 */
function gatewayContract(definition: Definition): string {
  const apis = definition.contract.apis ?? {};
  const pages = Object.values(definition.entries).filter((card): card is PageCard => card.level === 'page');
  const needed = new Set(pages.filter(page => page.needs === 'signed-in').flatMap(page => Object.values(page.data ?? {}).map(item => item.call)));
  const calls = Object.fromEntries(Object.entries(definition.contract.calls).filter(([name, call]) => needed.has(name) || (call.backend.api !== undefined && viaGateway(apis[call.backend.api]))));
  const used = new Set(Object.values(calls).map(call => call.backend.api).filter((api): api is string => api !== undefined));
  const contract = {
    calls,
    apis: Object.fromEntries(Object.entries(apis).filter(([name]) => used.has(name))),
    pages: Object.fromEntries(
      pages
        .filter(page => page.needs !== undefined || Object.values(page.data ?? {}).some(item => Object.hasOwn(calls, item.call)))
        .map(page => [page.name, { ...(page.needs === undefined ? {} : { needs: page.needs }), data: Object.fromEntries(Object.entries(page.data ?? {}).map(([key, item]) => [key, { call: item.call }])) }]),
    ),
    providers: Object.keys(definition.providers ?? {}).sort(),
  };
  return [
    `// ${GENERATED_NOTE}`,
    '',
    '/** What the gateway needs of the definition. Give it to `createGateway` as `contract`. It holds names only, never a token. */',
    // `as const`, or a method or a session source widens to any text and `createGateway` will not take it.
    `export const GATEWAY_CONTRACT = ${JSON.stringify(contract, null, 2)} as const;`,
    '',
  ].join('\n');
}
