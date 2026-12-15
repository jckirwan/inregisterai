import { validate } from '@inregister/definition/schema';
import type { Api, Call, SessionSource } from '@inregister/definition';

/**
 * The gateway (record 0060): the one place a token is added to a call.
 *
 * A site mounts it in its own server. It takes a plain `Request` and gives a plain `Response`, so any server that speaks
 * the web's own Request and Response can host it. The page calls it by call name; the gateway adds the site's token or
 * turns the visitor's session cookie into the backend's token, sends the call to the API's own address, and answers with
 * the API's answer. The browser never holds a token, and page code never sees one.
 *
 * It answers three paths under its prefix (`/ir-gateway` by default):
 * - `POST <prefix>/call/<name>` with `{ "input": { ... } }`: makes the named call.
 * - `GET <prefix>/session`: `{ "signedIn": true | false }`, and nothing else about the visitor.
 * - `POST <prefix>/sign-out`: ends the session at the provider and clears the cookie.
 */

/** What the gateway needs of the definition: the calls, the APIs, and which pages need a signed-in visitor. No token is in it. */
export interface GatewayContract {
  readonly calls: Readonly<Record<string, Call>>;
  readonly apis?: Readonly<Record<string, Api>>;
  /** Each page's `needs` and the calls in its `data`, so the gateway refuses a signed-in page's calls with no session. */
  readonly pages?: Readonly<Record<string, { readonly needs?: string; readonly data?: Readonly<Record<string, { readonly call: string }>> }>>;
  /** The sign-in adapters the definition declares in `providers/`. Only these may be given as `adapters`. */
  readonly providers?: readonly string[];
}

/**
 * A sign-in adapter, by its fixed shape (0060, IR649). Each function is given the session text from the visitor's cookie
 * and never sees anything else of the request.
 */
export interface SessionAdapter {
  /** The backend's token for this session, or `undefined` when it is not a session. */
  token(session: string): Promise<string | undefined>;
  /** A new session after the backend refused the token once, or `undefined` when there is none to be had. */
  refresh(session: string): Promise<string | undefined>;
  /** Ends the session where it was made. */
  signOut(session: string): Promise<void>;
  /**
   * Whose session this is: any text that stays the same for one person across sessions, such as the provider's user id.
   * Optional. The page never sees it: the gateway answers only a keyed hash of it, so a page can tell the same visitor
   * came back, and nothing more. Left out, the page cannot tell, and gives nothing of one session to the next.
   */
  subject?(session: string): Promise<string | undefined>;
}

export interface GatewayOptions {
  readonly contract: GatewayContract;
  /** Values anyone may see, such as each API's address, by the names the definition gives. */
  readonly settings?: Readonly<Record<string, string>>;
  /** Tokens and keys, by the names the definition gives. They stay in this process. */
  readonly secrets?: Readonly<Record<string, string>>;
  /** For `visitor-session` APIs: turns the visitor's session into a backend token. Left out, the session is the token. */
  readonly visitor?: SessionAdapter;
  /** For `provider` APIs: the site's adapters, by the names in `providers/`. */
  readonly adapters?: Readonly<Record<string, SessionAdapter>>;
  /** Where the gateway answers. Default `/ir-gateway`. */
  readonly prefix?: string;
  /** The cookie that holds the visitor's session. Default `__Host-ir-session`, which a browser only takes over HTTPS on this host. */
  readonly cookie?: string;
  /** Also read the session from `Authorization: Bearer`, for a caller that is not a browser. Default off. */
  readonly bearer?: boolean;
  /** Origins other than the gateway's own that may call it. A browser on any other origin is refused. Default none. */
  readonly origins?: readonly string[];
  /** Asked once per call before anything else is done. True refuses it with 429. */
  readonly over?: (request: Request) => boolean;
  /** For the registry's own gateway: only these sources and methods, only `https:` APIs, no cookie and no visitor. */
  readonly only?: { readonly sources: readonly SessionSource[]; readonly methods: readonly string[]; readonly https: true };
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  /** Told what happened to each call, by name and status. Never a token, a session or an input. */
  readonly log?: (line: string) => void;
  /**
   * The key the visitor's subject is hashed with. Give the same one to every copy of the site's server, so they answer the
   * same subject. Left out, each gateway makes its own at start, and a visitor whose session ran out across a restart is
   * treated as someone new.
   */
  readonly subjectKey?: string;
}

export interface Gateway {
  /** Answers one request. A path outside the prefix is answered 404. */
  handle(request: Request): Promise<Response>;
  /** Does this address belong to the gateway? For a server that hosts other routes too. */
  owns(url: string | URL): boolean;
}

/** The most a call's input may be, in bytes. */
export const MAX_INPUT = 64 * 1024;
const DEFAULT_WAIT = 10_000;
const VISITOR_SOURCES: readonly string[] = ['visitor-session', 'provider'];
const IN_THE_ADDRESS = new Set(['GET', 'HEAD', 'DELETE']);
const ADAPTER_FUNCTIONS = ['token', 'refresh', 'signOut'] as const;

/** The session source of the API a call goes to. The app's own backend, or an API with no session, is `none`. */
export function sourceOf(contract: GatewayContract, call: Call): SessionSource {
  const api = call.backend.api === undefined ? undefined : contract.apis?.[call.backend.api];
  return api?.session?.source ?? 'none';
}

/** The calls a page that needs a signed-in visitor reads. The gateway refuses each of them with no session. */
export function signedInCalls(contract: GatewayContract): Set<string> {
  const out = new Set<string>();
  for (const page of Object.values(contract.pages ?? {})) {
    if (page.needs !== 'signed-in') continue;
    for (const item of Object.values(page.data ?? {})) out.add(item.call);
  }
  return out;
}

/** Does this call go through a gateway? Only when its API names a session source other than `none`. Every other call goes as it always did. */
export function goesThroughGateway(contract: GatewayContract, name: string): boolean {
  const call = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
  return call !== undefined && sourceOf(contract, call) !== 'none';
}

/** A `Set-Cookie` value for the visitor's session: HttpOnly, Secure, SameSite=Lax, for the whole site. For a site's own sign-in route. */
export function sessionCookie(session: string, options: { readonly cookie?: string; readonly maxAge?: number } = {}): string {
  const name = options.cookie ?? DEFAULT_COOKIE;
  return `${name}=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax${options.maxAge === undefined ? '' : `; Max-Age=${Math.max(0, Math.floor(options.maxAge))}`}`;
}

/** A `Set-Cookie` value that takes the session cookie away. */
export function clearSessionCookie(options: { readonly cookie?: string } = {}): string {
  return `${options.cookie ?? DEFAULT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

const DEFAULT_COOKIE = '__Host-ir-session';

function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at < 0 || part.slice(0, at).trim() !== name) continue;
    try {
      const value = decodeURIComponent(part.slice(at + 1).trim());
      return value === '' ? undefined : value;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * A request's body as text, counted in bytes as it arrives. Past `most`, the rest is not read: the stream is cancelled and
 * 'too-large' is answered, whatever length the caller said.
 */
export async function readLimited(request: Request, most: number): Promise<string | 'too-large'> {
  const reader = request.body?.getReader();
  if (reader === undefined) return '';
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      await reader.cancel().catch(() => undefined);
      return 'too-large';
    }
    parts.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(whole);
}

function isAdapter(value: unknown): value is SessionAdapter {
  return typeof value === 'object' && value !== null && ADAPTER_FUNCTIONS.every(name => typeof (value as Record<string, unknown>)[name] === 'function');
}

/** The session text is the token, as is: for a `visitor-session` API whose backend reads the site's own session. */
const passThrough: SessionAdapter = {
  token: async session => session,
  refresh: async () => undefined,
  signOut: async () => undefined,
};

type Provided = { readonly $setting?: string; readonly $secret?: string; readonly prefix?: string };

/** Makes a gateway. Throws when an adapter is missing, undeclared, or not the fixed shape, so a wrong start fails at once and not on a visitor's call. */
export function createGateway(options: GatewayOptions): Gateway {
  const { contract } = options;
  const prefix = (options.prefix ?? '/ir-gateway').replace(/\/+$/, '');
  const cookie = options.cookie ?? DEFAULT_COOKIE;
  const send = options.fetch ?? ((input: string, init: RequestInit) => fetch(input, init));
  const log = options.log ?? ((): void => undefined);
  const registry = options.only !== undefined;
  const needSession = signedInCalls(contract);
  const declared = new Set(contract.providers ?? []);
  const adapters = new Map<string, SessionAdapter>();
  for (const [name, adapter] of Object.entries(options.adapters ?? {})) {
    if (contract.providers !== undefined && !declared.has(name)) throw new Error(`The adapter "${name}" is not declared in providers/. Register its card through the door first.`);
    if (!isAdapter(adapter)) throw new Error(`The adapter "${name}" does not have the fixed shape: ${ADAPTER_FUNCTIONS.join(', ')}.`);
    adapters.set(name, adapter);
  }
  if (options.visitor !== undefined && !isAdapter(options.visitor)) throw new Error(`The visitor adapter does not have the fixed shape: ${ADAPTER_FUNCTIONS.join(', ')}.`);
  if (!registry) {
    for (const [name, api] of Object.entries(contract.apis ?? {})) {
      const provider = api.session?.provider;
      if (api.session?.source === 'provider' && (provider === undefined || !adapters.has(provider))) throw new Error(`The API "${name}" takes the visitor's session from the provider "${provider ?? ''}", whose adapter was not given.`);
    }
  }

  /** The adapter that reads a visitor's session for this API. */
  const adapterFor = (api: Api | undefined): SessionAdapter | undefined => {
    const session = api?.session;
    if (session?.source === 'visitor-session') return options.visitor ?? passThrough;
    if (session?.source === 'provider' && session.provider !== undefined) return adapters.get(session.provider);
    return undefined;
  };
  /** Every adapter the definition uses, to sign a visitor out everywhere. */
  const visitorAdapters = (): SessionAdapter[] => {
    const found = new Set<SessionAdapter>();
    for (const api of Object.values(contract.apis ?? {})) {
      const adapter = adapterFor(api);
      if (adapter !== undefined) found.add(adapter);
    }
    return [...found];
  };
  /**
   * The adapters that can check a session: the site's own `visitor` and every provider. The pass-through cannot: it takes
   * any text as a token, so it is never proof that anyone is signed in.
   */
  const verifiers = (): SessionAdapter[] => visitorAdapters().filter(adapter => adapter !== passThrough);
  const needsSignIn = needSession.size > 0 || Object.values(contract.pages ?? {}).some(page => page.needs === 'signed-in');
  if (!registry && needsSignIn && verifiers().length === 0) {
    throw new Error('A page needs a signed-in visitor, but the gateway cannot check a session: the visitor\'s session is passed through as it is. Give "visitor", an adapter whose token() answers undefined for a session that is not real, or use a provider.');
  }

  /** The origin a browser called from, when it is one this gateway answers and not its own. */
  const otherOrigin = (request: Request): string | undefined => {
    const origin = request.headers.get('origin');
    return origin !== null && origin !== new URL(request.url).origin && (options.origins ?? []).includes(origin) ? origin : undefined;
  };
  const corsFor = (request: Request): Record<string, string> => {
    if (registry) return { 'access-control-allow-origin': '*' };
    const origin = otherOrigin(request);
    return origin === undefined ? {} : { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', vary: 'origin' };
  };
  type Reply = (status: number, body: unknown, headers?: Record<string, string>) => Response;
  /** Answers one request in JSON, never cached, with the CORS headers that request may have. */
  const replyTo =
    (request: Request): Reply =>
    (status, body, headers = {}) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...corsFor(request), ...headers } });

  const sessionOf = (request: Request): string | undefined => {
    if (registry) return undefined;
    const fromCookie = readCookie(request.headers.get('cookie'), cookie);
    if (fromCookie !== undefined) return fromCookie;
    if (options.bearer === true) return /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
    return undefined;
  };

  /** The adapter that knows this session, if any can check it. Keeps no token. */
  const whoKnows = async (session: string | undefined): Promise<SessionAdapter | undefined> => {
    if (session === undefined) return undefined;
    for (const adapter of verifiers()) {
      try {
        if ((await adapter.token(session)) !== undefined) return adapter;
      } catch {
        // An adapter that fails says no one is signed in. Nothing of why is passed on.
      }
    }
    return undefined;
  };
  /** Is someone signed in on this session? */
  const signedIn = async (session: string | undefined): Promise<boolean> => (await whoKnows(session)) !== undefined;

  /** A key made once per gateway, unless the site gives one, so the subject cannot be worked back from a guess. */
  const subjectKey = crypto.subtle.importKey('raw', options.subjectKey === undefined ? crypto.getRandomValues(new Uint8Array(32)) : new TextEncoder().encode(options.subjectKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  /** Whose session this is, as a keyed hash of what the adapter says, or `undefined` when it cannot say. */
  const subjectOf = async (adapter: SessionAdapter, session: string): Promise<string | undefined> => {
    if (adapter.subject === undefined) return undefined;
    let who: string | undefined;
    try {
      who = await adapter.subject(session);
    } catch {
      return undefined;
    }
    if (typeof who !== 'string' || who === '') return undefined;
    const adapterName = Object.entries(options.adapters ?? {}).find(([, one]) => one === adapter)?.[0] ?? 'visitor';
    const signed = await crypto.subtle.sign('HMAC', await subjectKey, new TextEncoder().encode(`${adapterName}\u0000${who}`));
    return [...new Uint8Array(signed)].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 32);
  };

  const value = (given: Provided, what: string): string => {
    const secret = given.$secret !== undefined;
    const name = secret ? given.$secret : given.$setting;
    const from = secret ? options.secrets : options.settings;
    const found = name !== undefined && from !== undefined && Object.hasOwn(from, name) ? from[name] : undefined;
    // Only the name is said, never a value.
    if (found === undefined) throw new GatewayProblem(500, `The gateway was not given the ${secret ? 'secret' : 'setting'} "${name ?? ''}" for ${what}.`);
    return `${given.prefix ?? ''}${found}`;
  };

  /** The request to the API, as the generated client builds it, with the token added here. */
  const build = (name: string, call: Call, input: Readonly<Record<string, unknown>>, token: string | undefined): { url: string; init: RequestInit } => {
    const api = call.backend.api === undefined ? undefined : contract.apis?.[call.backend.api];
    if (api === undefined) throw new GatewayProblem(404, `The call "${name}" does not go to an API the gateway knows.`);
    const base = value(api.base, `the address of "${call.backend.api ?? ''}"`).replace(/\/+$/, '');
    let origin: URL;
    try {
      origin = new URL(base);
    } catch {
      throw new GatewayProblem(500, `The address of "${call.backend.api ?? ''}" is not an address.`);
    }
    if (origin.protocol !== 'https:' && (registry || origin.protocol !== 'http:')) throw new GatewayProblem(500, `The address of "${call.backend.api ?? ''}" must be https.`);
    const fixed = Object.fromEntries(Object.entries(call.fixed ?? {}).map(([field, given]) => [field, typeof given === 'object' && given !== null && '$setting' in given ? value(given as Provided, `the fixed value "${field}"`) : given]));
    // Only the fields the call takes are sent, each the input's own, and a fixed value wins over what the page sent.
    const takes = call.takes?.properties ?? {};
    const rest: Record<string, unknown> = {};
    for (const field of Object.keys(input)) {
      if (Object.hasOwn(takes, field) && !Object.hasOwn(fixed, field)) rest[field] = input[field];
    }
    for (const [field, given] of Object.entries(fixed)) rest[field] = given;
    const headers: Record<string, string> = {};
    for (const [header, given] of Object.entries({ ...api.headers, ...call.headers })) headers[header.toLowerCase()] = value(given, `the header "${header}"`);
    if (token !== undefined) headers[(api.session?.header ?? 'authorization').toLowerCase()] = `${api.session?.prefix ?? 'Bearer '}${token}`;
    const path = call.backend.path.replace(/\{([^}]*)\}/g, (_blank: string, field: string) => {
      const filled = rest[field];
      if (typeof filled !== 'string' && typeof filled !== 'number') throw new GatewayProblem(400, `The call "${name}" needs "${field}" to fill its path.`);
      const text = String(filled);
      if (text === '' || text === '.' || text === '..') throw new GatewayProblem(400, `The call "${name}" cannot put "${text}" in its path.`);
      delete rest[field];
      return encodeURIComponent(text);
    });
    const left = Object.entries(rest).filter(([, item]) => item !== undefined);
    let url = `${base}${path}`;
    let body: string | undefined;
    if (left.length > 0 && !IN_THE_ADDRESS.has(call.backend.method)) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(Object.fromEntries(left));
    } else if (left.length > 0) {
      const query = new URLSearchParams();
      for (const [field, item] of left) {
        if (item === null) continue;
        for (const one of Array.isArray(item) ? item : [item]) query.append(field, typeof one === 'object' && one !== null ? JSON.stringify(one) : String(one));
      }
      const text = query.toString();
      if (text !== '') url = `${url}?${text}`;
    }
    // Whatever the input was, the call goes to the API's own origin and nowhere else.
    if (new URL(url).origin !== origin.origin) throw new GatewayProblem(400, `The call "${name}" would leave its API's address.`);
    return { url, init: { method: call.backend.method, headers, redirect: 'manual', ...(body === undefined ? {} : { body }) } };
  };

  const forward = async (name: string, call: Call, input: Readonly<Record<string, unknown>>, token: string | undefined): Promise<Response> => {
    const { url, init } = build(name, call, input, token);
    const wait = call.wait ?? DEFAULT_WAIT;
    try {
      return await send(url, { ...init, signal: AbortSignal.timeout(wait) });
    } catch {
      throw new GatewayProblem(504, `The call "${name}" did not answer within ${wait} milliseconds.`);
    }
  };

  /** The API's answer, passed on as JSON only. Its headers, cookies included, never reach the page. */
  const answerOf = async (json: Reply, name: string, upstream: Response, extra: Record<string, string>): Promise<Response> => {
    if (upstream.status >= 300 && upstream.status < 400) return json(502, { error: `The API for "${name}" tried to send the call elsewhere. The gateway does not follow.` }, extra);
    if (!upstream.ok) return json(upstream.status >= 500 ? 502 : upstream.status, { error: `The API answered "${name}" with ${upstream.status}.`, status: upstream.status }, extra);
    let body: unknown;
    try {
      body = await upstream.json();
    } catch {
      return json(502, { error: `The API's answer to "${name}" was not JSON.` }, extra);
    }
    return json(200, body, extra);
  };

  const call = async (request: Request, name: string): Promise<Response> => {
    const json = replyTo(request);
    if (request.method !== 'POST') return json(405, { error: 'Calls are made with POST.' }, { allow: 'POST' });
    if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return json(415, { error: 'Send the input as JSON.' });
    if (options.over?.(request) === true) return json(429, { error: 'Too many calls. Wait a little and try again.' }, { 'retry-after': '30' });
    const known = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
    if (known === undefined) return json(404, { error: `There is no call named "${name}".` });
    const source = sourceOf(contract, known);
    // Only calls whose API names a session source come here. A public call is made by the page itself, as it always was.
    if (source === 'none') return json(404, { error: `The call "${name}" does not go through the gateway.` });
    if (options.only !== undefined && (!options.only.sources.includes(source) || !options.only.methods.includes(known.backend.method))) {
      return json(403, { error: `The call "${name}" cannot go through this gateway. It forwards only ${options.only.methods.join(', ')} calls to ${options.only.sources.join(', ')} APIs.` });
    }
    // A page that needs a signed-in visitor is held here as well as in the page: its calls need a session (0060).
    if (registry && needSession.has(name)) return json(401, { error: 'signed-out' });
    // The length a caller says is not trusted: the body is counted as it arrives, and cut off once it passes the most.
    const text = await readLimited(request, MAX_INPUT);
    if (text === 'too-large') return json(413, { error: `The input is too large. The most is ${MAX_INPUT} bytes.` }, { connection: 'close' });
    let parsed: unknown;
    try {
      parsed = text === '' ? {} : JSON.parse(text);
    } catch {
      return json(400, { error: 'The body must be JSON such as { "input": { } }.' });
    }
    const given = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as { input?: unknown }).input : undefined;
    const input = given === undefined || given === null ? {} : given;
    if (typeof input !== 'object' || Array.isArray(input)) return json(400, { error: 'The input must be an object of fields.' });
    if (known.takes !== undefined) {
      const named = known.takes.properties ?? {};
      const unknown = Object.keys(input).filter(field => !Object.hasOwn(named, field));
      if (unknown.length > 0) return json(400, { error: `The call "${name}" does not take ${unknown.map(field => JSON.stringify(field)).join(', ')}.` });
      const issues = validate(input, known.takes, name);
      if (issues.length > 0) return json(400, { error: `The input of "${name}" does not fit what it takes: ${issues.slice(0, 3).join('; ')}.` });
    } else if (Object.keys(input).length > 0) return json(400, { error: `The call "${name}" takes nothing.` });
    const fields = input as Readonly<Record<string, unknown>>;
    const api = known.backend.api === undefined ? undefined : contract.apis?.[known.backend.api];
    const session = sessionOf(request);
    const hadCookie = readCookie(request.headers.get('cookie'), cookie) !== undefined;
    const signOut = hadCookie ? { 'set-cookie': clearSessionCookie({ cookie }) } : {};

    try {
      if (source === 'site-token') {
        if (needSession.has(name) && !(await signedIn(session))) return json(401, { error: 'signed-out' }, signOut);
        const token = api?.session?.token === undefined ? undefined : value(api.session.token, `the token of "${known.backend.api ?? ''}"`);
        const upstream = await forward(name, known, fields, token);
        log(`gateway: ${name} ${upstream.status}`);
        // A site token the API refuses is the site's to fix. The visitor stays signed in.
        if (upstream.status === 401) return json(502, { error: `The API refused the site's token for "${name}".` });
        return await answerOf(json, name, upstream, {});
      }
      if (!VISITOR_SOURCES.includes(source)) return json(404, { error: `The call "${name}" does not go through the gateway.` });
      const adapter = adapterFor(api);
      if (adapter === undefined) return json(500, { error: `The gateway has no adapter for "${name}".` });
      if (session === undefined) return json(401, { error: 'signed-out' });
      // A signed-in page's call needs a session an adapter has checked. A session passed through as it is proves nothing.
      if (needSession.has(name) && !(await signedIn(session))) return json(401, { error: 'signed-out' }, signOut);
      const token = await adapter.token(session);
      if (token === undefined) return json(401, { error: 'signed-out' }, signOut);
      const first = await forward(name, known, fields, token);
      if (first.status !== 401) {
        log(`gateway: ${name} ${first.status}`);
        return await answerOf(json, name, first, {});
      }
      // Refused once: refresh once and try once more. Never a second refresh, so it can never loop.
      const renewed = await adapter.refresh(session).catch(() => undefined);
      const again = renewed === undefined ? undefined : await adapter.token(renewed).catch(() => undefined);
      const second = again === undefined ? undefined : await forward(name, known, fields, again);
      if (second !== undefined && second.status !== 401 && renewed !== undefined) {
        log(`gateway: ${name} ${second.status} after one refresh`);
        return await answerOf(json, name, second, hadCookie ? { 'set-cookie': sessionCookie(renewed, { cookie }) } : {});
      }
      log(`gateway: ${name} refused after one refresh; the visitor is signed out`);
      await adapter.signOut(renewed ?? session).catch(() => undefined);
      return json(401, { error: 'signed-out' }, signOut);
    } catch (problem) {
      if (problem instanceof GatewayProblem) return json(problem.status, { error: problem.message });
      log(`gateway: ${name} failed`);
      return json(502, { error: `The call "${name}" failed at the gateway.` });
    }
  };

  /** A browser always says where a call comes from. A gateway that reads cookies answers its own site, and the origins it was given, only. */
  const sameSite = (request: Request): boolean => {
    const origin = request.headers.get('origin');
    return origin === null || origin === new URL(request.url).origin || otherOrigin(request) !== undefined;
  };

  return {
    owns(url) {
      const path = new URL(url, 'http://localhost').pathname;
      return path === prefix || path.startsWith(`${prefix}/`);
    },
    async handle(request) {
      const json = replyTo(request);
      const path = new URL(request.url).pathname;
      if (!this.owns(path)) return json(404, { error: 'Nothing is served at this address.' });
      // The registry's gateway takes no cookie, so any site may call it. A site's own gateway answers its own pages only.
      if (!registry && !sameSite(request)) return json(403, { error: 'This gateway answers its own site only.' });
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...corsFor(request), 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' } });
      const rest = path.slice(prefix.length);
      const named = /^\/call\/([^/]+)$/.exec(rest);
      if (named?.[1] !== undefined) {
        let name: string;
        try {
          name = decodeURIComponent(named[1]);
        } catch {
          return json(404, { error: 'There is no such call.' });
        }
        return call(request, name);
      }
      if (registry) return json(404, { error: 'Nothing is served at this address.' });
      if (rest === '/session') {
        if (request.method !== 'GET') return json(405, { error: 'Ask with GET.' }, { allow: 'GET' });
        const session = sessionOf(request);
        const adapter = await whoKnows(session);
        if (adapter === undefined || session === undefined) return json(200, { signedIn: false });
        const subject = await subjectOf(adapter, session);
        return json(200, { signedIn: true, ...(subject === undefined ? {} : { subject }) });
      }
      if (rest === '/sign-out') {
        if (request.method !== 'POST') return json(405, { error: 'Sign out with POST.' }, { allow: 'POST' });
        const session = sessionOf(request);
        if (session !== undefined) for (const adapter of visitorAdapters()) await adapter.signOut(session).catch(() => undefined);
        return json(200, { signedIn: false }, { 'set-cookie': clearSessionCookie({ cookie }) });
      }
      return json(404, { error: 'Nothing is served at this address.' });
    },
  };
}

/** A refusal the gateway says plainly. Its message names things, never a value. */
class GatewayProblem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
