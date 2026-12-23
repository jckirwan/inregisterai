/**
 * How a site reaches its backend, seen from its imports and its calls, so the to-do list can name the recipe for each way
 * and the draft contract can hold the calls that are certain. Anything uncertain goes on the list with why, never into the
 * contract. No header, token or value is read into anything written: only names, methods and paths that were checked.
 */
import { dirname, join } from 'node:path';
import { readAddress } from './address.ts';
import type { Address } from './address.ts';
import { codeOf, fieldsOf, importsOf, lineAt, literal, partsAt } from './source.ts';
import type { Imported } from './source.ts';
import type { TodoItem } from './todo.ts';

export type Recipe =
  | 'api-rtk-query'
  | 'api-redux'
  | 'api-graphql'
  | 'api-apollo'
  | 'api-query-functions'
  | 'api-axios'
  | 'api-vue'
  | 'api-laravel'
  | 'api-wordpress'
  | 'sign-in-oidc'
  | 'sign-in-saml';

export interface ReadCall {
  readonly method: string;
  readonly path: string;
  readonly takes?: Readonly<Record<string, string>>;
  readonly from: 'rtk-query' | 'axios' | 'ofetch' | 'wordpress';
}

/** A source file, by its path from the project with `/` between folders. */
export interface SourceFile {
  readonly file: string;
  readonly text: string;
}

export interface Alias {
  readonly prefix: string;
  /** Paths from the project. */
  readonly folders: readonly string[];
}

export interface ApiRead {
  readonly calls: readonly ReadCall[];
  readonly items: readonly TodoItem[];
}

interface Note {
  readonly file: string;
  readonly line: number;
  readonly what: string;
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];
const NOT_WRITTEN = 'its address is not written in the call';
const NO_METHOD = 'its method is not written in the call';
const BINDING_FILE = /\.(?:tsx?|jsx?|mts|mjs|vue|svelte)$/;

interface Instance {
  readonly kind: 'axios' | 'ofetch' | 'wordpress';
  /** The base the instance adds to each path, when it is written as a string. */
  readonly base?: Address;
  /** Set when the base is there and cannot be used. */
  readonly refused?: string;
}

/** A call before the backends it goes to are known. */
interface Pending {
  readonly recipe: Recipe;
  readonly at: { readonly file: string; readonly line: number };
  readonly method: string;
  readonly address: Address;
  readonly base?: Address;
  readonly from: ReadCall['from'];
  readonly sends: readonly string[];
}

/** The base written in a `create` or `fetchBaseQuery` object. A value the site's settings hold is left to the client. */
function baseOf(expression: string | undefined): { base?: Address; refused?: string } {
  const written = literal(expression);
  if (written === undefined) return {};
  const content = written.template ? written.content.replace(/^\$\{[^{}]*\}/, '') : written.content;
  if (content === '') return {};
  const address = readAddress(content, written.template);
  return 'reason' in address ? { refused: address.reason } : { base: address };
}

/** The file an import names, among those read: a relative path, a tsconfig alias, or the usual `@/` and `~/`. */
function resolveImport(from: string, module: string, files: ReadonlySet<string>, aliases: readonly Alias[]): string | undefined {
  const starts: string[] = [];
  if (module.startsWith('.')) starts.push(join(dirname(from), module));
  for (const alias of aliases) if (alias.prefix !== '' && module.startsWith(alias.prefix)) for (const folder of alias.folders) starts.push(join(folder, module.slice(alias.prefix.length)));
  if (/^[@~]\//.test(module)) starts.push(join('src', module.slice(2)), module.slice(2));
  const endings = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.mts', '.vue', '/index.ts', '/index.tsx', '/index.js'];
  for (const start of starts) for (const ending of endings) if (files.has(`${start}${ending}`)) return `${start}${ending}`;
  return undefined;
}

/** The instances a file makes: by their own name, and by the name each is exported under (`default` for a default export). */
function instancesIn(code: string): { local: Map<string, Instance>; exported: Map<string, Instance> } {
  const local = new Map<string, Instance>();
  const exported = new Map<string, Instance>();
  const create = /(?:(export\s+default)|(export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]{1,200})?=|(this\.[A-Za-z_$][\w$]*)\s*=)\s*(axios|ofetch|\$fetch)\s*\.\s*create\s*\(/g;
  for (const match of code.matchAll(create)) {
    const fields = fieldsOf(partsAt(code, match.index + match[0].length - 1)?.[0]);
    const instance: Instance = { kind: match[5] === 'axios' ? 'axios' : 'ofetch', ...baseOf(fields?.get('baseURL') ?? fields?.get('baseUrl')) };
    const name = match[3] ?? match[4];
    if (match[1] !== undefined) exported.set('default', instance);
    if (name === undefined) continue;
    local.set(name, instance);
    if (match[2] !== undefined) exported.set(name, instance);
  }
  const defaults = new Set([...code.matchAll(/export\s+default\s+([A-Za-z_$][\w$.]*)/g)].map(match => match[1]));
  for (const [name, instance] of local) if (defaults.has(name)) exported.set('default', instance);
  for (const block of code.matchAll(/export\s*\{([^{}]*)\}/g)) {
    for (const part of (block[1] ?? '').split(',')) {
      const [was = '', as] = part.trim().split(/\s+as\s+/);
      const instance = local.get(was);
      if (instance !== undefined) exported.set(as ?? was, instance);
    }
  }
  return { local, exported };
}

/** The names in an object a call sends, when it is written out. */
function namesSent(expression: string | undefined): string[] {
  return [...(fieldsOf(expression)?.keys() ?? [])].filter(name => /^[A-Za-z_][\w-]{0,40}$/.test(name));
}

const SEND_SECOND = ['post', 'put', 'patch'];

/** A name, a verb when there is one, type arguments, and the bracket. */
const CALL = /(?<![\w$.])((?:this\.)?[A-Za-z_$][\w$]*)\s*(?:\.\s*(get|post|put|patch|delete|head|request)\s*)?(?:<[^()]{0,200}?>\s*)?\(/g;

const recipeOf = (instance: Instance): Recipe => (instance.kind === 'axios' ? 'api-axios' : instance.kind === 'wordpress' ? 'api-wordpress' : 'api-query-functions');

/** Every call one file makes on the names that call: what can be read, and why the rest cannot. */
function callsIn(file: string, code: string, bindings: ReadonlyMap<string, Instance>, pending: Pending[], unread: (recipe: Recipe, note: Note) => void): void {
  for (const match of code.matchAll(CALL)) {
    const name = match[1] ?? '';
    const instance = bindings.get(name);
    if (instance === undefined) continue;
    const recipe = recipeOf(instance);
    const line = lineAt(code, match.index);
    const refuse = (reason: string): void => unread(recipe, { file, line, what: `A call on ${name} is not in the contract: ${reason}.` });
    const args = partsAt(code, match.index + match[0].length - 1);
    if (args === undefined || args.length === 0) continue;
    const verb = match[2] === 'request' ? undefined : match[2];
    // `api({ url, method })`, or `api(url, options)`.
    const config = verb === undefined && args[0]?.startsWith('{') === true ? fieldsOf(args[0]) : undefined;
    const options = config ?? (verb === undefined ? fieldsOf(args[1]) : undefined);
    if (verb === undefined && config === undefined && args[1] !== undefined && options === undefined) {
      refuse(NO_METHOD);
      continue;
    }
    const wordpress = instance.kind === 'wordpress';
    const written = literal(wordpress ? config?.get('path') : config !== undefined ? config.get('url') : args[0]);
    if (written === undefined) {
      refuse(NOT_WRITTEN);
      continue;
    }
    const method = (verb ?? (options?.has('method') === true ? literal(options.get('method'))?.content : 'get') ?? '').toUpperCase();
    if (!METHODS.includes(method)) {
      refuse(NO_METHOD);
      continue;
    }
    let content = written.content;
    if (wordpress) content = `/wp-json${content.startsWith('/') ? '' : '/'}${content}`;
    else if (instance.base !== undefined && !content.startsWith('/') && !/^(?:https?:|\$\{)/.test(content)) content = `/${content}`;
    const address = readAddress(content, written.template);
    if ('reason' in address) {
      refuse(address.reason);
      continue;
    }
    if (instance.refused !== undefined) {
      refuse(`the base address ${name} is made with cannot be used: ${instance.refused}`);
      continue;
    }
    // GraphQL goes by its operations, not by its one address.
    if (address.path.endsWith('/graphql')) continue;
    const takesBody = verb !== undefined && SEND_SECOND.includes(verb);
    const body = takesBody ? args[1] : undefined;
    const settings = config ?? fieldsOf(args[takesBody ? 2 : 1]);
    const sends = [body, settings?.get('data'), settings?.get('body'), settings?.get('params'), settings?.get('query')].flatMap(namesSent);
    pending.push({ recipe, at: { file, line }, method, address, ...(instance.base === undefined || address.origin !== undefined ? {} : { base: instance.base }), from: instance.kind, sends });
  }
}

export interface Endpoint {
  readonly name: string;
  readonly kind: 'query' | 'mutation';
  readonly line: number;
  /** The method and address, or why the endpoint cannot be read. */
  readonly read: { readonly method: string; readonly address: Address } | { readonly reason: string };
}

/** The endpoints a file of RTK Query defines. */
export function rtkEndpoints(code: string): Endpoint[] {
  const starts = [...code.matchAll(/(?<![\w$])([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$]*\s*\.\s*(query|mutation)\s*[<(]/g)];
  return starts.map((start, i): Endpoint => {
    const body = code.slice(start.index, starts[i + 1]?.index ?? code.length);
    const [, name = '', kind] = start;
    const at = { name, kind: kind === 'mutation' ? ('mutation' as const) : ('query' as const), line: lineAt(code, start.index) };
    const refuse = (reason: string): Endpoint => ({ ...at, read: { reason } });
    if (/\bqueryFn\b/.test(body)) return refuse('it runs a function of its own');
    const quoted = /(?:\burl\s*:|\bquery\s*:\s*(?:async\s*)?(?:\([^)]{0,300}\)|[\w$]+)\s*=>)\s*(['"`])((?:(?!\1)[^\\]|\\.){0,2000})\1(\s*\+)?/.exec(body);
    if (quoted === null || quoted[3] !== undefined) return refuse(NOT_WRITTEN);
    const written = quoted[2] ?? '';
    const address = readAddress(/^(?:\/|https?:|\$\{)/.test(written) ? written : `/${written}`, quoted[1] === '`');
    if ('reason' in address) return refuse(address.reason);
    const method = /\bmethod\s*:\s*['"`](\w+)['"`]/.exec(body)?.[1]?.toUpperCase() ?? (at.kind === 'mutation' ? 'POST' : 'GET');
    return METHODS.includes(method) ? { ...at, read: { method, address } } : refuse(NO_METHOD);
  });
}

/**
 * A document with its comments, its strings and its `${...}` blanked, keeping every newline: they say nothing about the
 * operations, and a default value is a value from the source. Walks forward once.
 */
function quiet(document: string): string {
  const out = document.split('');
  let braces = true;
  let i = 0;
  while (i < document.length) {
    const char = document.charAt(i);
    let to = i;
    if (document.startsWith('"""', i)) {
      const close = document.indexOf('"""', i + 3);
      to = close === -1 ? document.length : close + 3;
    } else if (char === '"') {
      to = i + 1;
      while (to < document.length && document.charAt(to) !== '"' && document.charAt(to) !== '\n') to += document.charAt(to) === '\\' ? 2 : 1;
      to += 1;
    } else if (char === '#') {
      const close = document.indexOf('\n', i);
      to = close === -1 ? document.length : close;
    } else if (braces && document.startsWith('${', i)) {
      const close = document.indexOf('}', i);
      if (close === -1) braces = false;
      else to = close + 1;
    }
    if (to === i) i += 1;
    else for (; i < to && i < out.length; i++) if (out[i] !== '\n') out[i] = ' ';
  }
  return out.join('');
}

/** The operations of one GraphQL document, as reads and writes, with what each takes. */
function operationsIn(file: string, document: string, firstLine: number): Note[] {
  const text = quiet(document);
  const notes: Note[] = [];
  let depth = 0;
  for (const match of text.matchAll(/\b(query|mutation|subscription)\b(?:\s+([_A-Za-z]\w*))?(?:\s*\(([^()]*)\))?|[{}()]/g)) {
    if (match[0] === '{' || match[0] === '(') depth += 1;
    else if (match[0] === '}' || match[0] === ')') depth -= 1;
    else if (depth === 0) {
      const line = firstLine + lineAt(text, match.index) - 1;
      const [, kind, name, variables = ''] = match;
      const takes = [...variables.matchAll(/\$([_A-Za-z]\w*)\s*:\s*([[\]!\w]+)/g)].map(found => `${found[1]}: ${found[2]}`);
      if (name === undefined) notes.push({ file, line, what: `A ${kind} has no name: name it, so it can be a call.` });
      else if (kind === 'subscription') notes.push({ file, line, what: `${name} is a subscription, which a recipe does not cover.` });
      else notes.push({ file, line, what: `${kind === 'query' ? 'Read' : 'Write'} ${name}(${takes.join(', ')}).` });
    }
  }
  return notes;
}

const SIGN_IN = "Sign-in moves to the registry's gateway, which holds every token on the server (0060): no token is kept in page code.";

interface Tool {
  readonly recipe: Recipe;
  readonly tool: string;
  readonly module?: RegExp;
  /** A name the import must take, when the module does more than one job. */
  readonly takes?: string;
  readonly use?: RegExp;
  /** Also needed in the same file. */
  readonly also?: RegExp;
}

const TOOL_NAMES: Readonly<Record<ReadCall['from'], string>> = { 'rtk-query': 'RTK Query', axios: 'axios', ofetch: 'ofetch', wordpress: 'the WordPress REST API' };

const CALLS = /(?<![\w$])(?:fetch|\$fetch|ofetch|apiFetch)\s*\(|\baxios\b|\b(?:api|http|client)\s*\.\s*(?:get|post|put|patch|delete)\s*[(<]/;

const TOOLS: readonly Tool[] = [
  { recipe: 'api-rtk-query', tool: 'RTK Query', module: /^@reduxjs\/toolkit\/query(?:\/.*)?$/ },
  { recipe: 'api-redux', tool: 'Redux thunks', module: /^@reduxjs\/toolkit$/, takes: 'createAsyncThunk' },
  { recipe: 'api-redux', tool: 'Redux thunks', module: /^redux-thunk$/ },
  { recipe: 'api-apollo', tool: 'Apollo Client', module: /^(?:@apollo\/client(?:\/.*)?|@vue\/apollo-composable)$/ },
  { recipe: 'api-graphql', tool: 'urql', module: /^(?:urql|@urql\/.+)$/ },
  { recipe: 'api-graphql', tool: 'graphql-request', module: /^graphql-request$/ },
  { recipe: 'api-axios', tool: 'axios', module: /^axios$/ },
  { recipe: 'api-query-functions', tool: 'TanStack Query', module: /^(?:@tanstack\/(?:[a-z]+-)?query(?:-core)?|react-query)$/ },
  { recipe: 'api-query-functions', tool: 'SWR', module: /^swr(?:\/.*)?$/ },
  { recipe: 'api-query-functions', tool: 'ofetch', module: /^ofetch$/, use: /(?<![\w$.])\$fetch\s*(?:<[^<>()]*>)?\(/ },
  { recipe: 'api-vue', tool: 'Pinia stores that fetch', module: /^pinia$/, also: CALLS },
  { recipe: 'api-laravel', tool: 'Inertia', module: /^@inertiajs\/.+$/ },
  { recipe: 'api-laravel', tool: "Laravel's Vite plugin", module: /^laravel-vite-plugin(?:\/.*)?$/ },
  { recipe: 'api-laravel', tool: "Laravel's Sanctum cookie", use: /['"`][^'"`\n]*\/sanctum\/csrf-cookie/ },
  { recipe: 'api-wordpress', tool: 'the WordPress REST API', module: /^(?:@wordpress\/api-fetch|wpapi)$/, use: /['"`][^'"`\n]*(?:\/wp-json\/|[?&]rest_route=)/ },
  { recipe: 'sign-in-oidc', tool: 'MSAL', module: /^@azure\/msal-.+$/ },
  { recipe: 'sign-in-oidc', tool: 'next-auth (check which provider it signs in with)', module: /^(?:next-auth|@auth\/(?:core|sveltekit|express))(?:\/.*)?$/ },
  { recipe: 'sign-in-oidc', tool: 'an OpenID Connect library', module: /^(?:oidc-client-ts|oidc-client|react-oidc-context|openid-client|passport-openidconnect|keycloak-js|angular-oauth2-oidc|@auth0\/.+)$/ },
  { recipe: 'sign-in-saml', tool: 'a SAML library', module: /^(?:passport-saml|@node-saml\/.+|saml2-js|samlify)$/ },
];

/** The line where a file shows a tool, or undefined when it does not. */
function uses(tool: Tool, code: string, imports: readonly Imported[]): number | undefined {
  if (tool.also !== undefined && !tool.also.test(code)) return undefined;
  const imported = tool.module === undefined ? undefined : imports.find(one => tool.module!.test(one.module) && (tool.takes === undefined || one.names.some(name => name.imported === tool.takes)));
  if (imported !== undefined) return imported.line;
  const used = tool.use?.exec(code);
  return used === null || used === undefined ? undefined : lineAt(code, used.index);
}

interface Seen {
  readonly tools: Set<string>;
  readonly unread: Note[];
  readonly read: Note[];
  readonly places: Note[];
}

/** Reads every source file of a site for the ways it reaches its backend. `composer` names the composer.json that requires Laravel. */
export function readApi(sources: readonly SourceFile[], aliases: readonly Alias[] = [], composer?: string): ApiRead {
  const files = sources.map(source => ({ file: source.file.replace(/[\r\n`]/g, '?'), text: source.text, code: /\.(?:graphql|gql)$/.test(source.file) ? '' : codeOf(source.file, source.text) }));
  const seen = new Map<Recipe, Seen>();
  const entry = (recipe: Recipe): Seen => {
    let found = seen.get(recipe);
    if (found === undefined) seen.set(recipe, (found = { tools: new Set(), unread: [], read: [], places: [] }));
    return found;
  };
  const place = (recipe: Recipe, tool: string, at: Note): void => {
    const found = entry(recipe);
    found.tools.add(tool);
    if (!found.places.some(one => one.file === at.file)) found.places.push(at);
  };
  if (composer !== undefined) place('api-laravel', 'Laravel', { file: composer, line: 1, what: 'Requires laravel/framework.' });

  const imports = new Map(files.map(source => [source.file, importsOf(source.code)]));
  const made = new Map(files.filter(source => BINDING_FILE.test(source.file)).map(source => [source.file, instancesIn(source.code)]));
  const known = new Set(files.map(source => source.file));
  const pending: Pending[] = [];

  // RTK Query's base is usually in another file than its endpoints, so it is looked for first. Two bases are not told apart.
  const rtkBases = files.flatMap(source => [...source.code.matchAll(/\bfetchBaseQuery\s*\(/g)].map(match => baseOf(fieldsOf(partsAt(source.code, match.index + match[0].length - 1)?.[0])?.get('baseUrl'))));
  const rtkBase = new Set(rtkBases.map(one => JSON.stringify(one))).size === 1 ? rtkBases[0]?.base : undefined;
  const usesRtk = [...imports.values()].some(list => list.some(one => /^@reduxjs\/toolkit\/query/.test(one.module))) || files.some(source => /\bcreateApi\s*\(|\.\s*(?:inject|enhance)Endpoints\s*\(/.test(source.code));
  const usesApollo = [...imports.values()].some(list => list.some(one => /^(?:@apollo\/client|@vue\/apollo-composable)/.test(one.module)));
  const graphql: Recipe = usesApollo ? 'api-apollo' : 'api-graphql';

  const documents: Note[] = [];
  for (const source of files) {
    const { file, code, text } = source;
    const here = imports.get(file) ?? [];
    for (const tool of TOOLS) {
      const line = uses(tool, code, here);
      if (line !== undefined) place(tool.recipe, tool.tool, { file, line, what: `Uses ${tool.tool}.` });
    }

    if (/\.(?:graphql|gql)$/.test(file)) documents.push(...operationsIn(file, text, 1));
    for (const match of code.matchAll(/(?<![\w$.])(?:gql|graphql)(?:\s*\()?\s*`([^`]*)`/g)) {
      documents.push(...operationsIn(file, match[1] ?? '', lineAt(code, match.index + match[0].indexOf('`'))));
    }
    if (!BINDING_FILE.test(file)) continue;

    for (const match of code.matchAll(/['"`][^'"`\n]*\/graphql['"`]/g)) {
      place(graphql, 'a GraphQL address', { file, line: lineAt(code, match.index), what: 'Sends to a GraphQL address.' });
    }
    // Other libraries have a `query` of their own, so only a file that lists endpoints is read for them.
    for (const endpoint of usesRtk && /\bendpoints\b|Endpoints\s*\(/.test(code) ? rtkEndpoints(code) : []) {
      const { line, read } = endpoint;
      if ('reason' in read) entry('api-rtk-query').unread.push({ file, line, what: `The endpoint ${endpoint.name} is not in the contract: ${read.reason}.` });
      else if (!read.address.path.endsWith('/graphql')) {
        const { method, address } = read;
        pending.push({ recipe: 'api-rtk-query', at: { file, line }, method, address, ...(rtkBase === undefined || address.origin !== undefined ? {} : { base: rtkBase }), from: 'rtk-query', sends: [] });
      }
    }
    for (const match of code.matchAll(/(?<![\w$.])useSWR\s*(?:<[^()]{0,200}?>)?\(\s*(['"])\/[^'"\n]*\1/g)) {
      entry('api-query-functions').unread.push({ file, line: lineAt(code, match.index), what: 'A call by an SWR key is not in the contract: what its fetcher sends is not read.' });
    }

    // The names in this file that make calls: instances made here or imported, and the functions that need none.
    const own = [...(made.get(file)?.local.entries() ?? [])];
    const bindings = new Map<string, Instance>(own);
    for (const one of here) {
      for (const name of one.names) {
        if (name.module === 'ofetch' && (name.imported === 'ofetch' || name.imported === '$fetch')) bindings.set(name.local, { kind: 'ofetch' });
        else if (name.module === '@wordpress/api-fetch' && name.imported === 'default') bindings.set(name.local, { kind: 'wordpress' });
        else {
          const target = resolveImport(file, name.module, known, aliases);
          const instance = target === undefined ? undefined : made.get(target)?.exported.get(name.imported);
          if (instance !== undefined) bindings.set(name.local, instance);
        }
      }
    }
    if (!bindings.has('$fetch')) bindings.set('$fetch', { kind: 'ofetch' });
    // The scan already reports calls on these names, and the draft reads them from its findings.
    bindings.delete('axios');
    bindings.delete('fetch');
    callsIn(file, code, bindings, pending, (recipe, note) => entry(recipe).unread.push(note));
    const nameless = /\baxios\s*\.\s*create\s*\([^()]*\)\s*\.\s*(?:get|post|put|patch|delete|head|request)\b/.exec(code);
    if (nameless !== null) entry('api-axios').unread.push({ file, line: lineAt(code, nameless.index), what: 'A call made straight on a new axios instance is not in the contract: give the instance a name.' });
    const first = own[0]?.[1];
    if (first !== undefined && /\.\s*interceptors\s*\.|\bheaders\s*:/.test(code)) {
      entry(recipeOf(first)).unread.push({ file, line: 1, what: 'It sets headers or interceptors: keep them in the connector, or on the server when they hold a token.' });
    }
  }

  // One document belongs to one library, so the operations are listed once.
  if (documents.length > 0) {
    const found = entry(graphql);
    found.read.push(...documents);
    if (found.tools.size === 0) found.tools.add('GraphQL');
  }

  // Which backend is the site's own. With one address named, the client is given it; with more, none is guessed.
  const origins = new Set(pending.flatMap(call => call.address.origin ?? call.base?.origin ?? []));
  const calls: ReadCall[] = [];
  const written = new Set<Recipe>();
  for (const call of pending) {
    // A tool seen only by its calls, with no import to show it, still has a place to point at.
    if (!seen.has(call.recipe) || entry(call.recipe).tools.size === 0) place(call.recipe, TOOL_NAMES[call.from], { ...call.at, what: `Uses ${TOOL_NAMES[call.from]}.` });
    const found = entry(call.recipe);
    const prefix = call.base === undefined || call.base.path === '/' || call.address.path.startsWith(`${call.base.path}/`) ? '' : call.base.path;
    const path = `${prefix}${call.address.path}`;
    if ((call.address.origin ?? call.base?.origin) !== undefined && origins.size > 1) {
      found.unread.push({ ...call.at, what: `${call.method} ${path} is not in the contract: the site calls more than one address, so add this one as an API in contract/apis.json.` });
      continue;
    }
    const blanks = [...(prefix === '' ? [] : (call.base?.blanks ?? [])), ...call.address.blanks];
    calls.push({ method: call.method, path, from: call.from, ...(blanks.length === 0 ? {} : { takes: Object.fromEntries(blanks.map(name => [name, 'string'])) }) });
    written.add(call.recipe);
    const also = [...new Set([...call.address.query, ...call.sends])].filter(name => !blanks.includes(name));
    if (also.length > 0) found.unread.push({ ...call.at, what: `${call.method} ${path} also sends ${also.join(', ')}: add each to what it takes, with its type.` });
  }

  const address = origins.size === 1 ? `Give createClient the baseUrl ${[...origins][0]}. ` : '';
  const items = [...seen]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([recipe, found]): TodoItem => {
      const rows = [...found.unread, ...found.read, ...found.places];
      const signIn = recipe.startsWith('sign-in-');
      const operations = found.read.some(note => /^(?:Read|Write) /.test(note.what)) ? ' The operations listed here are not in the draft contract yet: write each as a call, a read or a write.' : '';
      return {
        code: 'api',
        recipe,
        severity: 'warning',
        message: `This site ${signIn ? 'signs people in' : 'reaches its backend'} with ${[...found.tools].join(', ') || recipe}. Recipe: ${recipe}.`,
        fix: signIn
          ? `${SIGN_IN} Follow recipes/${recipe}.`
          : `${written.has(recipe) ? address : ''}Follow recipes/${recipe}: register its connector and move over call by call, with both ways running side by side.${operations}`,
        where: [...new Set(rows.map(row => row.file))],
        clears: rows.length,
        findings: rows,
      };
    });
  return { calls, items };
}
