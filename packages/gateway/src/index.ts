import { validate } from '@inregister/definition/schema';
import { fileFields, isAllowedHeader, isFile, isRead, sentAs } from '@inregister/definition';
import type { Api, Call, SessionSource } from '@inregister/definition';
import type { Connector, ConnectorRequest } from '../../web/src/contract/connector.ts';
import { TICKET_WAIT, askLiveTicket, ticketAddress } from '../../web/src/server/live-ticket.ts';
import { STREAMS_AT_ONCE, STREAMS_EACH, STREAM_LIFE, STREAM_RECHECK, holdStream } from './streams.ts';
import type { GatewaySaid, HeldStream, StreamOptions } from './streams.ts';

export type { Connector, ConnectorRequest };
export { eventsOf } from './streams.ts';
export type { GatewaySaid, StreamEvent, StreamOptions } from './streams.ts';

/**
 * The gateway (record 0060): the one place a token is added to a call.
 *
 * A site mounts it in its own server. It takes a plain `Request` and gives a plain `Response`, so any server that speaks
 * the web's own Request and Response can host it. The page calls it by call name; the gateway adds the site's token or
 * turns the visitor's session cookie into the backend's token, sends the call to the API's own address, and answers with
 * the API's answer. The browser never holds a token, and page code never sees one.
 *
 * It answers three paths under its prefix (`/ir-gateway` by default):
 * - `POST <prefix>/call/<name>` with `{ "input": { ... } }`: makes the named call. A call that takes files is sent as a form:
 *   the part `input` with that JSON object, and a part `files.<field>` for each file (0158).
 * - `GET <prefix>/session`: `{ "signedIn": true | false }`, and nothing else about the visitor.
 * - `POST <prefix>/sign-out`: ends the session at the provider and clears the cookie.
 *
 * With `streams`, `POST <prefix>/stream/<name>` with the call's input holds a live answer open (0159, `streams.ts`).
 *
 * With `live`, another: `POST <prefix>/live-ticket` answers `{ "ticket": "..." }`, a one-time code that opens a hosted
 * project's live socket (0025, 0123). The project's key stays here.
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
 * and never sees anything else of the request. `undefined` means there is no such session. A function that throws means
 * it cannot tell now (0075): the gateway answers 503, keeps the cookie, remembers nothing and ends nothing.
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
  /**
   * Was this session replaced by a `refresh` a moment ago, by any copy of the site's server (0075)? Optional, for a site
   * that runs several copies. It answers only yes or no, never the new session, and no once the person has signed out.
   */
  justRenewed?(session: string): Promise<boolean>;
}

/** `fetch`, held by the gateway for one call (0096). It adds the token, so the connector never sees it. */
export type GatewaySend = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/**
 * Makes the connector for one call (0096). It is made anew each time, so a tool that keeps answers cannot give one visitor
 * another's. It must send with `send`: that is the only place the token is added, and it goes only to the API's own address.
 */
export type GatewayConnector = (send: GatewaySend) => Connector;

/**
 * Opens the backend's own stream for one question of one visitor (0159), and gives what it says as it comes. It must ask with
 * `send`, which adds the token and goes only to the API's own address. `eventsOf` reads server-sent events.
 */
export type GatewayStream = (send: GatewaySend, request: ConnectorRequest) => AsyncIterable<GatewaySaid>;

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
  /**
   * Asked once per request, on every route, before anything else is done. True refuses it with 429. Left out, each
   * caller (see `clientOf`) gets `DEFAULT_CALLS_A_MINUTE` a minute across /call, /session and /sign-out.
   */
  readonly over?: (request: Request) => boolean;
  /**
   * Which caller a request is from, for the default limit: the address your server's socket saw (for example Bun's
   * `server.requestIP(request)`), or the entry your own proxy adds. A request alone does not carry it, and a header a
   * caller sends can be forged, so a site gateway does not start without this or `over`.
   */
  readonly clientOf?: (request: Request) => string;
  /**
   * For a `visitor-session` API with no `visitor` adapter, where the session is passed through as it is: ends that
   * session on your backend at sign-out. Required then, because clearing the cookie alone leaves a copied session working.
   */
  readonly endSession?: (session: string) => Promise<void>;
  /** How long a session cookie the gateway sets again after a refresh lasts, in seconds. Give what your sign-in gives. */
  readonly maxAge?: number;
  /** The most a caller's body may take to arrive, in milliseconds. Default 10 seconds. */
  readonly bodyWait?: number;
  /**
   * For calls that take files (0158): the most one call's files and input may be together, in bytes (`most`, default
   * `MAX_FILES`), how long they may take to arrive, in milliseconds (`wait`, default a minute), and how many such calls
   * may be arriving or on their way at once, since each is held in memory (`atOnce`, default 16).
   */
  readonly files?: { readonly most?: number; readonly wait?: number; readonly atOnce?: number };
  /**
   * The site runs one copy of its server. Without it, a gateway whose adapters have no `subject()` warns at start: the id
   * it makes for each session lives in one process, so with several copies the page cannot tell one visitor from the
   * next, and forgets their kept work (it fails safe). Give the adapter a `subject()` when the site runs several copies.
   */
  readonly singleCopy?: boolean;
  /** For the registry's own gateway: only these sources and methods, only `https:` APIs, no cookie and no visitor. */
  readonly only?: { readonly sources: readonly SessionSource[]; readonly methods: readonly string[]; readonly https: true };
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  /**
   * The site's own way of sending the calls of an API whose token the gateway adds, by the API's name (0096). For a GraphQL
   * backend, for example. The registry's own gateway takes none.
   */
  readonly connectors?: Readonly<Record<string, GatewayConnector>>;
  /**
   * The calls whose answer stays live by a stream this gateway holds, by the call's name (0159). Each reads, and goes through
   * the gateway. For a server that stays up: one that runs only for each request cannot hold a stream.
   */
  readonly streams?: Readonly<Record<string, GatewayStream>>;
  /** How long a stream is held, how often its session is asked about, and how many there may be. */
  readonly streaming?: StreamOptions;
  /**
   * For a site that follows a project on a hosted registry (0123): the project's address, such as
   * `https://registry.example.com/p/shop`, and its key. The gateway asks for one-time codes with the key and hands the
   * browser only the code. Anyone who can reach the gateway can follow the project.
   */
  readonly live?: { readonly registry: string; readonly key: string };
  /** Told what happened to each call, by name and status. Never a token, a session or an input. */
  readonly log?: (line: string) => void;
  /**
   * The key the visitor's subject is hashed with. Give the same one to every copy of the site's server, so they answer the
   * same subject. Left out, each gateway makes its own at start, and a visitor whose session ran out across a restart is
   * treated as someone new. At least 32 bytes. The subject it makes is a pseudonym every script on the page can read.
   */
  readonly subjectKey?: string;
}

export interface Gateway {
  /** Answers one request. A path outside the prefix is answered 404. */
  handle(request: Request): Promise<Response>;
  /** Does this address belong to the gateway? For a server that hosts other routes too. */
  owns(url: string | URL): boolean;
  /** Forgets what is known about a session at once, and stops its calls on their way: call it when your backend or provider revokes one. */
  forget(session: string): void;
}

/** The most a call's input may be, in bytes. */
export const MAX_INPUT = 64 * 1024;
/** The most a call's files and input may be together, in bytes, when the site does not say (0158). */
export const MAX_FILES = 10 * 1024 * 1024;
const DEFAULT_FILES_WAIT = 60_000;
const DEFAULT_FILES_AT_ONCE = 16;
/** Sent with a call's files. A browser asks first before another site may send it, as it does for a JSON body. */
export const FILES_HEADER = 'ir-files';
const DEFAULT_WAIT = 10_000;
const VISITOR_SOURCES: readonly string[] = ['visitor-session', 'provider'];
const IN_THE_ADDRESS = new Set(['GET', 'HEAD', 'DELETE']);
const ADAPTER_FUNCTIONS = ['token', 'refresh', 'signOut'] as const;
/** Calls, session asks and sign-outs one caller may make in a minute when the site gives no `over`. */
export const DEFAULT_CALLS_A_MINUTE = 300;
/** The longest an adapter's answer about a session is kept, so asks made together make one. Short, so a revoked session ends soon. */
export const CHECK_KEEP = 2_000;
/**
 * How long the gateway remembers that a session was just rotated by a refresh: only that it was, never what it became.
 * A 401 for such a session in that time is answered RETRY_STATUS, so a call that was on its way is sent again with the
 * browser's current cookie, and nothing is refreshed or ended twice. A few seconds, at most MOST_KEPT marks.
 */
export const ROTATED_KEEP = 10_000;
/**
 * The answer to a call whose session was rotated a moment ago: `409`, `{ "error": "retry" }` and `ir-retry: once`. The
 * generated client sends such a call once more, and only once; the browser then sends the cookie the refresh set.
 */
export const RETRY_STATUS = 409;
/** A session rotated a moment ago and shown this many times since is taken as stolen, and ended. */
export const THEFT_SHOWINGS = 3;
/** The longest a sign-out's answer waits for a refresh still on its way. What it makes is ended whenever it lands. */
const END_WAIT = 1000;
/** A signed-out session shown later than this is not a request that was already on its way. */
const SHOWN_LATE = 10_000;
/** The most sessions whose check is kept at once. */
const MOST_KEPT = 10_000;
const DEFAULT_BODY_WAIT = 10_000;
/** The name a session cookie must have: a browser keeps a `__Host-` cookie to this host only, so a sibling cannot plant one. */
const HOST_ONLY = '__Host-';
const ADAPTER_NAME = /^[a-z0-9-]+$/;
/** Between the name of the adapter that issued a session and the session, in the cookie. */
const ISSUER_MARK = '~';
/** The name the site's own adapter, or the pass-through, has in a session cookie. No provider may take it. */
const VISITOR_ADAPTER = 'visitor';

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

/**
 * A `Set-Cookie` value for the visitor's session: HttpOnly, Secure, SameSite=Lax, for the whole site. For a site's own
 * sign-in route. `adapter` names who issued it (a provider's name, or "visitor"), so the gateway gives the session to that
 * adapter only. It is needed when the site has more than one adapter that can check a session.
 */
export function sessionCookie(session: string, options: { readonly cookie?: string; readonly maxAge?: number; readonly adapter?: string } = {}): string {
  const name = options.cookie ?? DEFAULT_COOKIE;
  if (options.adapter !== undefined && !ADAPTER_NAME.test(options.adapter)) throw new Error(`"${options.adapter}" is not an adapter's name.`);
  const value = options.adapter === undefined ? session : `${options.adapter}${ISSUER_MARK}${session}`;
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax${options.maxAge === undefined ? '' : `; Max-Age=${Math.max(0, Math.floor(options.maxAge))}`}`;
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
 * 'too-large' is answered, whatever length the caller said. Past `wait` milliseconds, 'too-slow' is answered the same way.
 */
export async function readLimited(request: Request, most: number, wait = DEFAULT_BODY_WAIT): Promise<string | 'too-large' | 'too-slow'> {
  const whole = await readBytes(request, most, wait);
  return typeof whole === 'string' ? whole : new TextDecoder('utf-8', { fatal: false }).decode(whole);
}

/** The same, as the bytes themselves. */
async function readBytes(request: Request, most: number, wait: number): Promise<Uint8Array<ArrayBuffer> | 'too-large' | 'too-slow'> {
  const reader = request.body?.getReader();
  if (reader === undefined) return new Uint8Array(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>(done => {
    timer = setTimeout(() => done('late'), wait);
  });
  for (;;) {
    const next = await Promise.race([reader.read(), late]);
    if (next === 'late') {
      await reader.cancel().catch(() => undefined);
      return 'too-slow';
    }
    const { done, value } = next;
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      clearTimeout(timer);
      await reader.cancel().catch(() => undefined);
      return 'too-large';
    }
    parts.push(value);
  }
  clearTimeout(timer);
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.byteLength;
  }
  return whole;
}

function isAdapter(value: unknown): value is SessionAdapter {
  return typeof value === 'object' && value !== null && ADAPTER_FUNCTIONS.every(name => typeof (value as Record<string, unknown>)[name] === 'function');
}

/** Is this host this machine? Only then may an API's address be plain http. */
function isLoopback(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
}

/**
 * The caller an address stands for: an IPv4 address as it is (an IPv4-mapped IPv6 address as its IPv4), an IPv6 address
 * as its /64, the block one home or one machine is given, so one caller cannot take a new share for each address in it.
 */
export function addressGroup(address: string): string {
  const plain = address.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(plain);
  if (mapped?.[1] !== undefined) return mapped[1];
  if (!plain.includes(':')) return plain;
  const [head = '', tail] = plain.split('::');
  const first = head === '' ? [] : head.split(':');
  const last = tail === undefined || tail === '' ? [] : tail.split(':');
  const groups = tail === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last];
  if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return plain;
  return `${groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * A per-caller count in a fixed one-minute window. Each request is a few steps, whatever the caller sent: a count and the
 * time its window began, never a list. Once a caller is over, nothing more is counted, so sending more never holds it
 * back for longer. At most MOST_KEPT callers are held; the one seen longest ago goes first.
 */
function perCaller(most: number): (key: string) => boolean {
  const seen = new Map<string, { start: number; count: number }>();
  return key => {
    const now = Date.now();
    let entry = seen.get(key);
    if (entry === undefined || now - entry.start >= 60_000) {
      entry = { start: now, count: 0 };
      seen.delete(key);
      seen.set(key, entry);
      if (seen.size > MOST_KEPT) seen.delete(seen.keys().next().value as string);
    }
    if (entry.count >= most) return true;
    entry.count += 1;
    return false;
  };
}

/**
 * The limit the gateway keeps, for a route of your own beside it, such as a sign-in's `over`: true once a caller has made
 * `most` requests in a minute. `clientOf` is what you give the gateway: the address your server's socket saw.
 */
export function limitCallers(clientOf: (request: Request) => string, most: number = DEFAULT_CALLS_A_MINUTE): (request: Request) => boolean {
  const counted = perCaller(most);
  return request => counted(addressGroup(clientOf(request)));
}

/**
 * Does a server that decodes this path once, and takes a backslash for a slash, find a `.` or `..` step in it? Such a path
 * may lead out of the API's address, so nothing is sent to it. Some servers drop what follows a `;` in a step before they
 * read it, so `..;a` is a `..` step too. Only the bytes that matter are decoded, so no text can fail.
 */
function hasDotStep(path: string): boolean {
  return path.replace(/%2e/gi, '.').replace(/%2f/gi, '/').replace(/%5c/gi, '/').split(/[\\/]/).some(step => /^\.\.?(?:;|%3b|$)/i.test(step));
}

type Provided = { readonly $setting?: string; readonly $secret?: string; readonly prefix?: string };

/** Makes a gateway. Throws when an adapter is missing, undeclared, or not the fixed shape, so a wrong start fails at once and not on a visitor's call. */
export function createGateway(options: GatewayOptions): Gateway {
  // An empty token would be sent as "Bearer " and the API's refusal would look like a bad token. A site reads its secrets from its
  // environment, where a missing one is an empty string, so it is refused here, naming the secret and never a value. (The registry's
  // own gateway is given only secrets that were set.)
  if (options.only === undefined) {
    for (const [name, secret] of Object.entries(options.secrets ?? {})) if (secret === '') throw new Error(`The secret "${name}" is empty. Give the gateway its value, or leave it out, so a missing one stops the server when it starts.`);
  }
  const { contract } = options;
  /** The session text is the token, as is: for a `visitor-session` API whose backend reads the site's own session. Sign-out ends it with the site's hook. */
  const passThrough: SessionAdapter = {
    token: async session => session,
    refresh: async () => undefined,
    signOut: async session => {
      await options.endSession?.(session);
    },
  };
  const prefix = (options.prefix ?? '/ir-gateway').replace(/\/+$/, '');
  const cookie = options.cookie ?? DEFAULT_COOKIE;
  const send = options.fetch ?? ((input: string, init: RequestInit) => fetch(input, init));
  const log = options.log ?? ((): void => undefined);
  const registry = options.only !== undefined;
  const needSession = signedInCalls(contract);
  const declared = new Set(contract.providers ?? []);
  const adapters = new Map<string, SessionAdapter>();
  for (const [name, adapter] of Object.entries(options.adapters ?? {})) {
    // "visitor" is the name the site's own adapter has in a session cookie. A provider of that name could take its sessions.
    if (name === VISITOR_ADAPTER) throw new Error(`A provider cannot be named "${VISITOR_ADAPTER}", the name the site's own adapter has in a session cookie. Choose another name.`);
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

  if (options.live !== undefined) {
    if (options.live.key === '') throw new Error('The project key in "live" is empty. Give the gateway its value, or leave "live" out.');
    ticketAddress(options.live.registry);
  }

  const connectors = new Map(Object.entries(options.connectors ?? {}));
  if (registry && connectors.size > 0) throw new Error('The registry\'s gateway takes no connectors: it runs no code of a site.');
  for (const name of connectors.keys()) {
    const api = Object.hasOwn(contract.apis ?? {}, name) ? contract.apis?.[name] : undefined;
    if (api === undefined) throw new Error(`"connectors" names the API "${name}", which the gateway's contract does not have.`);
    if ((api.session?.source ?? 'none') === 'none') throw new Error(`The API "${name}" has no session source, so its calls do not come to the gateway. Give its connector to the client in the page.`);
  }
  if (!registry) {
    for (const [name, one] of Object.entries(contract.calls)) {
      if (one.backend.method === undefined && sourceOf(contract, one) !== 'none' && !connectors.has(one.backend.api)) throw new Error(`The call "${name}" has no method and path, so it needs a connector for the API "${one.backend.api}". Give it in "connectors".`);
    }
  }

  const streams = new Map(Object.entries(options.streams ?? {}));
  if (registry && streams.size > 0) throw new Error('The registry\'s gateway holds no streams: it runs no code of a site.');
  for (const name of streams.keys()) {
    const known = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
    if (known === undefined) throw new Error(`"streams" names the call "${name}", which the gateway's contract does not have.`);
    if (!isRead(known)) throw new Error(`"streams" names the call "${name}", which does not read. Only an answer that is shown can stay live.`);
    const source = sourceOf(contract, known);
    if (source === 'none') throw new Error(`"streams" names the call "${name}", which does not go through the gateway. Give its stream to the page's layer, as "live".`);
    // Nothing could say that such a session ended, so the stream would outlive it.
    if (source === 'visitor-session' && options.visitor === undefined) throw new Error(`"streams" names the call "${name}", whose session is passed through as it is, so the gateway cannot tell when it ends. Give "visitor", an adapter whose token() answers undefined for a session that is not real.`);
    if (source === 'site-token' && options.clientOf === undefined) throw new Error(`"streams" names the call "${name}", which anyone may ask. Give "clientOf", so the gateway can count how many streams each caller has.`);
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
  if (!registry && visitorAdapters().includes(passThrough) && options.endSession === undefined) {
    throw new Error('A visitor-session API passes the session through as it is, and the gateway was given no sign-out hook. Give "endSession", which ends the session on your backend, or a "visitor" adapter: clearing the cookie alone leaves a copied session working.');
  }
  if (!registry && !cookie.startsWith(HOST_ONLY)) throw new Error(`The session cookie "${cookie}" must start with ${HOST_ONLY}, so a browser keeps it to this host and a sibling site cannot plant one.`);
  if (options.subjectKey !== undefined && new TextEncoder().encode(options.subjectKey).byteLength < 32) throw new Error('The subject key must be at least 32 bytes, so the subject cannot be worked back from a guess.');
  /** The name each adapter is known by in a session cookie: its provider name, or "visitor". */
  const nameOf = (adapter: SessionAdapter): string => (adapter === passThrough || adapter === options.visitor ? 'visitor' : ([...adapters].find(([, one]) => one === adapter)?.[0] ?? 'visitor'));
  const byName = (name: string): SessionAdapter | undefined => visitorAdapters().find(adapter => nameOf(adapter) === name);
  if (!registry && verifiers().length > 0 && verifiers().every(adapter => adapter.subject === undefined) && options.singleCopy !== true) {
    log('gateway: no adapter has subject(), so the id the gateway gives each session lives in this process only. With several copies of the server, give the adapter a subject(); with one, set singleCopy: true.');
  }
  if (!registry && verifiers().length > 1) {
    log(`gateway: more than one adapter can check a session (${verifiers().map(nameOf).join(', ')}). Set each cookie with sessionCookie(session, { adapter }), or its session goes to none of them and sign-out cannot end it.`);
  }
  const clientOf = options.clientOf;
  if (!registry && options.over === undefined && clientOf === undefined) {
    throw new Error('The gateway cannot tell callers apart. Give "clientOf", the address your server\'s socket saw, so each caller has its own share of DEFAULT_CALLS_A_MINUTE, or give your own "over".');
  }
  const over = options.over ?? limitCallers(clientOf ?? (() => ''));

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

  /** A visitor's session as the request holds it, with the adapter that issued it when the cookie says. */
  interface Held {
    readonly text: string;
    readonly issuer: string | undefined;
    readonly fromCookie: boolean;
  }
  const parse = (value: string, fromCookie: boolean): Held => {
    const at = value.indexOf(ISSUER_MARK);
    const named = at > 0 ? value.slice(0, at) : '';
    if (ADAPTER_NAME.test(named) && byName(named) !== undefined) return { text: value.slice(at + 1), issuer: named, fromCookie };
    return { text: value, issuer: undefined, fromCookie };
  };
  const sessionOf = (request: Request): Held | undefined => {
    if (registry) return undefined;
    const fromCookie = readCookie(request.headers.get('cookie'), cookie);
    if (fromCookie !== undefined) return parse(fromCookie, true);
    if (options.bearer === true) {
      const bearer = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
      if (bearer !== undefined) return parse(bearer, false);
    }
    return undefined;
  };
  /**
   * The one adapter a session goes to: the one the cookie names, or, when the cookie names none, the only adapter that can
   * check a session (or the pass-through when there is none). With more than one, a session that does not say goes nowhere.
   */
  const issuerOf = (held: Held): SessionAdapter | undefined => {
    if (held.issuer !== undefined) return byName(held.issuer);
    const checking = verifiers();
    if (checking.length === 1) return checking[0];
    if (checking.length === 0 && visitorAdapters().includes(passThrough)) return passThrough;
    return undefined;
  };

  /** One question to an adapter. A throw is "cannot tell now" (0075). Why is never passed on: it may hold the session. */
  const ask = async <T>(adapter: SessionAdapter, what: string, question: () => Promise<T>): Promise<T> => {
    try {
      return await question();
    } catch {
      log(`gateway: ${nameOf(adapter)} ${what}() failed, so it cannot be told whether the session is good`);
      throw new GatewayProblem(503, 'Sign-in cannot be checked just now. Try again in a moment.');
    }
  };

  /** What an adapter said about a session, kept a little while and shared by every ask made meanwhile. */
  const checks = new Map<string, { readonly answer: Promise<string | undefined>; readonly until: number }>();
  const keyOf = (adapter: SessionAdapter, session: string): string => `${nameOf(adapter)}\u0000${session}`;
  const tokenOf = (adapter: SessionAdapter, session: string): Promise<string | undefined> => {
    const key = keyOf(adapter, session);
    // A session signed out is asked of no adapter, and nothing is kept for it.
    if (ended.has(key)) return Promise.resolve(undefined);
    const kept = checks.get(key);
    if (kept !== undefined && kept.until > Date.now()) return kept.answer;
    const answer = ask(adapter, 'token', () => adapter.token(session));
    checks.delete(key);
    checks.set(key, { answer, until: Date.now() + CHECK_KEEP });
    // An adapter that could not tell has said nothing, so nothing is kept.
    answer.catch(() => {
      if (checks.get(key)?.answer === answer) checks.delete(key);
    });
    if (checks.size > MOST_KEPT) checks.delete(checks.keys().next().value as string);
    return answer;
  };
  const forgetChecks = (adapter: SessionAdapter, session: string): void => {
    checks.delete(keyOf(adapter, session));
  };
  /**
   * Something that runs once for a session while it runs: asks that come meanwhile wait for it and share its result. Once
   * it is done it is forgotten, so a later ask with the same old session runs it for itself.
   */
  const once = <T>(store: Map<string, Promise<T>>, key: string, work: () => Promise<T>): Promise<T> => {
    const running = store.get(key);
    if (running !== undefined) return running;
    const started = work();
    store.set(key, started);
    void started.finally(() => store.delete(key)).catch(() => undefined);
    return started;
  };
  const refreshes = new Map<string, Promise<Renewal | undefined>>();
  const asking = new Map<string, Promise<boolean>>();
  const endings = new Map<string, Promise<boolean>>();
  /**
   * The calls on their way, by each session they belong to: the one a call came with, and any that session was renewed to
   * meanwhile. Signing out any of them ends the call. A call takes itself out when it is done.
   */
  interface Underway {
    gone: boolean;
    readonly keys: Set<string>;
    /** Ends a stream at once. A call on its way looks at `gone` in place of this. */
    readonly end?: (why: 'signed-out' | 'later') => void;
  }
  const underway = new Map<string, Set<Underway>>();
  const follow = (one: Underway, key: string): void => {
    one.keys.add(key);
    const calls = underway.get(key) ?? new Set();
    calls.add(one);
    underway.set(key, calls);
  };
  const unfollow = (one: Underway): void => {
    for (const key of one.keys) {
      const calls = underway.get(key);
      calls?.delete(one);
      if (calls?.size === 0) underway.delete(key);
    }
  };
  const endUnderway = (key: string): void => {
    for (const one of [...(underway.get(key) ?? [])]) {
      one.gone = true;
      one.end?.('signed-out');
    }
  };
  /**
   * Sessions signed out here, which this copy never honours again: a new sign-in gives a new session. At most MOST_KEPT,
   * the oldest out first; one pushed out is the adapter's to refuse, as it is on every other copy.
   */
  const ended = new Map<string, { readonly at: number; told: boolean }>();
  /**
   * Sessions a refresh rotated a moment ago, each to the time its mark ends. What replaced one is kept only to end it too:
   * a request that was not waiting on that refresh is never handed what it gave, so an old session someone copied cannot
   * pick up the new one. Cleared when the session is ended or forgotten.
   */
  const rotated = new Map<string, { until: number; shown: number; next?: string }>();
  /** How many times a session rotated a moment ago has now been shown, or 0 when it is not marked. */
  const shownRotated = (adapter: SessionAdapter, session: string): number => {
    const key = keyOf(adapter, session);
    const mark = rotated.get(key);
    if (mark === undefined) return 0;
    if (mark.until <= Date.now()) {
      rotated.delete(key);
      return 0;
    }
    mark.shown += 1;
    return mark.shown;
  };
  /** `next` is kept only to end it with the session it replaced. It is never handed to a request. */
  const markRotated = (key: string, next?: string): void => {
    rotated.delete(key);
    rotated.set(key, { until: Date.now() + ROTATED_KEEP, shown: 0, ...(next === undefined ? {} : { next }) });
    if (rotated.size > MOST_KEPT) rotated.delete(rotated.keys().next().value as string);
  };
  /** What a refresh made, and, when its session was signed out meanwhile, the ending of it. */
  interface Renewal {
    readonly session: string;
    readonly ending?: Promise<boolean>;
  }
  const refreshOnce = (adapter: SessionAdapter, session: string): Promise<Renewal | undefined> => {
    const key = keyOf(adapter, session);
    if (ended.has(key)) return Promise.resolve(undefined);
    return once(refreshes, key, async () => {
      const renewed = await ask(adapter, 'refresh', () => adapter.refresh(session));
      if (renewed === undefined) return undefined;
      // A session the adapter cannot name keeps its opaque id across a refresh.
      const id = opaque.get(key);
      if (id !== undefined) keepOpaque(keyOf(adapter, renewed), id);
      for (const one of [...(underway.get(key) ?? [])]) follow(one, keyOf(adapter, renewed));
      // Signed out while it was being made: it is ended too, however late this is.
      if (ended.has(key)) return { session: renewed, ...(renewed === session ? {} : { ending: endOnce(adapter, renewed) }) };
      markRotated(key, renewed);
      // A stream was opened with the token before this one: the page opens another, with the cookie it is given now.
      for (const one of [...(underway.get(key) ?? [])]) one.end?.('later');
      return { session: renewed };
    });
  };
  /**
   * Signs a session out. From this call on, before anything is awaited, this copy never honours it again, whatever comes
   * of the adapter's `signOut`, and neither any session made from it. False when the adapter could not end one of them:
   * it may still be live where it was made.
   */
  const endOnce = (adapter: SessionAdapter, session: string): Promise<boolean> => {
    const key = keyOf(adapter, session);
    const was = ended.get(key);
    ended.delete(key);
    ended.set(key, was ?? { at: Date.now(), told: false });
    if (ended.size > MOST_KEPT) ended.delete(ended.keys().next().value as string);
    endUnderway(key);
    forgetChecks(adapter, session);
    const next = rotated.get(key)?.next;
    rotated.delete(key);
    const replaced = next === undefined || next === session ? undefined : endOnce(adapter, next);
    return once(endings, key, async () => {
      const own = (async () => adapter.signOut(session))().then(
        () => true,
        () => false,
      );
      const renewed = replaced ?? refreshes.get(key)?.then(made => made?.ending, () => undefined);
      // The answer waits a little while only for a refresh still on its way. What it makes is ended whenever it lands.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const after = renewed === undefined ? undefined : await Promise.race([renewed, new Promise<undefined>(done => (timer = setTimeout(() => done(undefined), END_WAIT)))]);
      clearTimeout(timer);
      // The session a refresh replaced may be gone already: that is no failure once what replaced it is ended.
      const done = after !== false && ((await own) || after === true);
      if (!done) log(`gateway: ${nameOf(adapter)} signOut() failed, so a session may still be live. Revoke it where it was made.`);
      return done;
    });
  };
  /**
   * Was this session renewed a moment ago: here, by the mark, or on another copy, by the adapter's `justRenewed`? Asked
   * before a session is refused, so a late ask with the old cookie does not count as signed out. Never for a bearer.
   */
  const renewedLately = async (adapter: SessionAdapter, held: Held): Promise<boolean> => {
    if (!held.fromCookie || adapter === passThrough) return false;
    const key = keyOf(adapter, held.text);
    if (ended.has(key)) return false;
    await refreshes.get(key)?.catch(() => undefined);
    if ((rotated.get(key)?.until ?? 0) > Date.now()) return true;
    // Showings that arrive together share one question.
    const said = adapter.justRenewed === undefined ? false : await once(asking, key, () => ask(adapter, 'justRenewed', async () => (await adapter.justRenewed?.(held.text)) === true));
    // Renewed here while the adapter was asked: the mark says so.
    if (ended.has(key)) return false;
    if (!said) return (rotated.get(key)?.until ?? 0) > Date.now();
    // Marked here too, so showings are counted on this copy as on the one that renewed it. A live mark keeps its count.
    if ((rotated.get(key)?.until ?? 0) <= Date.now()) markRotated(key);
    return true;
  };

  const isEnded = (adapter: SessionAdapter, session: string): boolean => ended.has(keyOf(adapter, session));
  /**
   * A signed-out session still shown well after: an adapter that hands the same one out at the next sign-in looks like
   * this. Said once for each, by the adapter's name and never the session. The mark stays.
   */
  const noteShown = (held: Held | undefined): void => {
    const adapter = held === undefined ? undefined : issuerOf(held);
    if (held === undefined || adapter === undefined) return;
    const mark = ended.get(keyOf(adapter, held.text));
    if (mark === undefined || mark.told || Date.now() - mark.at <= SHOWN_LATE) return;
    mark.told = true;
    log(`gateway: a session from ${nameOf(adapter)} was shown again after it was signed out. It stays signed out: the adapter must give a new session at each sign-in.`);
  };

  /** The adapter that knows this session, if it can check it. Keeps no token. */
  const whoKnows = async (held: Held | undefined): Promise<SessionAdapter | undefined> => {
    if (held === undefined) return undefined;
    const adapter = issuerOf(held);
    // The pass-through takes any text as a token, so it is never proof that anyone is signed in.
    if (adapter === undefined || adapter === passThrough) return undefined;
    return (await tokenOf(adapter, held.text)) === undefined ? undefined : adapter;
  };
  /** Is someone signed in on this session? */
  const signedIn = async (held: Held | undefined): Promise<boolean> => (await whoKnows(held)) !== undefined;

  /** A key made once per gateway, unless the site gives one, so the subject cannot be worked back from a guess. */
  const subjectKey = crypto.subtle.importKey('raw', options.subjectKey === undefined ? crypto.getRandomValues(new Uint8Array(32)) : new TextEncoder().encode(options.subjectKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  /**
   * For an adapter with no `subject`, a random made for each session the first time it is asked about, kept beside the
   * session and carried over its refresh. Never the session itself. At most MOST_KEPT; one forgotten is made again, which
   * only means the page forgets more.
   */
  const opaque = new Map<string, string>();
  const keepOpaque = (key: string, id: string): void => {
    opaque.delete(key);
    opaque.set(key, id);
    if (opaque.size > MOST_KEPT) opaque.delete(opaque.keys().next().value as string);
  };
  const hex = (bytes: Uint8Array): string => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  /**
   * Whose session this is, as a keyed hash: of what the adapter says, or, when it cannot say, of the issuer and a random
   * kept for this session. So the page always has an id to tell one visitor from the next, and never one that two
   * different sessions share by accident.
   */
  const subjectOf = async (adapter: SessionAdapter, session: string): Promise<string | undefined> => {
    let who: string | undefined;
    if (adapter.subject !== undefined) {
      // A throw is not "no subject": an id made up now would tell the page someone else signed in.
      const said = await ask(adapter, 'subject', async () => adapter.subject?.(session));
      who = typeof said === 'string' && said !== '' ? `subject\u0000${said}` : undefined;
    }
    if (who === undefined) {
      const key = keyOf(adapter, session);
      let id = opaque.get(key);
      if (id === undefined) {
        id = hex(crypto.getRandomValues(new Uint8Array(16)));
        keepOpaque(key, id);
      }
      who = `session\u0000${id}`;
    }
    const signed = await crypto.subtle.sign('HMAC', await subjectKey, new TextEncoder().encode(`${nameOf(adapter)}\u0000${who}`));
    return hex(new Uint8Array(signed)).slice(0, 32);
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

  interface Built {
    readonly url: string;
    readonly init: RequestInit & { readonly method: string; readonly headers: Readonly<Record<string, string>> };
    /** The API's address, which every request of the call stays under. */
    readonly base: URL;
    /** What the page gave that the call takes, and the call's fixed values. Its files are apart. */
    readonly input: Readonly<Record<string, unknown>>;
    readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;
  }
  /** The request to the API, as the generated client builds it, with the token added here. */
  const build = (name: string, call: Call, input: Readonly<Record<string, unknown>>, token: string | undefined): Built => {
    const api = call.backend.api === undefined ? undefined : contract.apis?.[call.backend.api];
    if (api === undefined) throw new GatewayProblem(404, `The call "${name}" does not go to an API the gateway knows.`);
    const base = value(api.base, `the address of "${call.backend.api ?? ''}"`).replace(/\/+$/, '');
    let origin: URL;
    try {
      origin = new URL(base);
    } catch {
      throw new GatewayProblem(500, `The address of "${call.backend.api ?? ''}" is not an address.`);
    }
    // Plain http only to this machine, for a site trying its gateway out. Never on the registry's gateway.
    if (origin.protocol !== 'https:' && (registry || origin.protocol !== 'http:' || !isLoopback(origin.hostname))) throw new GatewayProblem(500, `The address of "${call.backend.api ?? ''}" must be https.`);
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
    // Only headers about what is asked go out (IR655): one that says where the request goes, how it is framed or which
    // method it is, is taken away here, whatever the definition says. A token whose header is taken away is not sent.
    for (const header of Object.keys(headers)) {
      if (!isAllowedHeader(header)) {
        delete headers[header];
        log(`gateway: ${name} sent without the header "${header}", which a call may not send`);
      }
    }
    let files: Record<string, Blob | readonly Blob[]> | undefined;
    for (const field of fileFields(call.takes)) {
      files ??= {};
      if (rest[field] !== undefined) files[field] = rest[field] as Blob | readonly Blob[];
      delete rest[field];
    }
    const whole = { ...rest };
    const { method, path: template } = sentAs(call);
    const path = template.replace(/\{([^}]*)\}/g, (_blank: string, field: string) => {
      const filled = rest[field];
      if (typeof filled !== 'string' && typeof filled !== 'number') throw new GatewayProblem(400, `The call "${name}" needs "${field}" to fill its path.`);
      const text = String(filled);
      if (text === '' || text === '.' || text === '..') throw new GatewayProblem(400, `The call "${name}" cannot put "${text}" in its path.`);
      delete rest[field];
      return encodeURIComponent(text);
    });
    const left = Object.entries(rest).filter(([, item]) => item !== undefined);
    let url = `${base}${path}`;
    let body: string | FormData | undefined;
    if (files !== undefined) {
      // As the generated client sends it: each field is a part, and each file is one. `fetch` writes the type, with its boundary.
      body = new FormData();
      for (const [field, item] of left) if (item !== null) for (const one of Array.isArray(item) ? item : [item]) body.append(field, typeof one === 'object' && one !== null ? JSON.stringify(one) : String(one));
      for (const [field, item] of Object.entries(files)) for (const file of isFile(item) ? [item] : item) body.append(field, file);
    } else if (left.length > 0 && !IN_THE_ADDRESS.has(method)) {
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
    if (hasDotStep(path)) throw new GatewayProblem(400, `The call "${name}" cannot put a "." or ".." step in its path.`);
    // Whatever the input was, the call goes to the API's own origin and nowhere else.
    // And under the API's own path there, whatever the definition says of the call's path (IR685).
    const to = new URL(url);
    const under = origin.pathname.replace(/\/+$/, '');
    const plain = template === '' || /^\/(?!\/)[^\\\u0000-\u001f\u007f]*$/.test(template);
    if (!plain || to.origin !== origin.origin || (to.pathname !== origin.pathname && to.pathname !== under && !to.pathname.startsWith(`${under}/`))) throw new GatewayProblem(400, `The call "${name}" would leave its API's address.`);
    return { url, init: { method, headers, redirect: 'manual', ...(body === undefined ? {} : { body }) }, base: origin, input: whole, ...(files === undefined ? {} : { files }) };
  };

  /**
   * `fetch` for one call, as a site's own code is given it (0096): it adds the token, and goes only under the API's own
   * address, with allowed headers, the card's own method, and only until `over` aborts or the session is gone.
   */
  const heldSend = (name: string, call: Call, { init, base }: Pick<Built, 'init' | 'base'>, gone: () => boolean, over: AbortSignal): GatewaySend => {
    const under = base.pathname.replace(/\/+$/, '');
    // A site's own token only ever reads (0060). GET is the one method that says so on the wire, GraphQL's reads included.
    const methods = sourceOf(contract, call) === 'site-token' ? ['GET'] : call.backend.method === undefined ? ['GET', 'POST'] : [call.backend.method];
    return async (to, given) => {
      const request = new Request(to, given);
      const address = new URL(request.url);
      const wrong = address.origin !== base.origin || hasDotStep(address.pathname) || (address.pathname !== under && !address.pathname.startsWith(`${under}/`)) ? 'an address that is not its API\'s' : !methods.includes(request.method) ? `${request.method}, and it may send only ${methods.join(' or ')}` : undefined;
      if (wrong !== undefined) {
        log(`gateway: the connector for ${name} asked to send ${wrong}. Nothing was sent.`);
        throw new Error(`The connector for "${name}" asked to send ${wrong}.`);
      }
      const { 'content-type': _ours, ...added } = init.headers;
      const headers = { ...Object.fromEntries([...request.headers].filter(([header]) => isAllowedHeader(header))), ...added };
      const body = request.body === null ? undefined : await request.arrayBuffer();
      // Asked last, with nothing awaited between this and the sending.
      if (gone()) throw new Error(`The visitor of "${name}" signed out, so nothing more is sent for it.`);
      if (over.aborted) throw new Error(`The call "${name}" is over, so nothing more is sent for it.`);
      return send(address.href, { method: request.method, headers, redirect: 'manual', signal: AbortSignal.any([over, request.signal]), ...(body === undefined ? {} : { body }) });
    };
  };

  /**
   * Sends a call with the connector the site gave for its API (0096), and gives back a plain answer, so everything after it
   * (one refresh, sign-out, what the page is told) is the same as for any call. The connector is code of the site's, so what
   * the gateway promises is held here and not left to it: the token is added in `held`, which goes only under
   * the API's own address, with allowed headers, the card's own method, and only while the call and its session last.
   */
  const connect = async (make: GatewayConnector, name: string, call: Call, { url, init, base, input, files }: Built, gone: () => boolean): Promise<Response> => {
    const wait = call.wait ?? DEFAULT_WAIT;
    const over = new AbortController();
    const held = heldSend(name, call, { init, base }, gone, over.signal);
    const type = init.headers['content-type'];
    const asked: ConnectorRequest = {
      name,
      ...(call.backend.api === undefined ? {} : { api: call.backend.api }),
      method: init.method,
      url,
      headers: type === undefined ? {} : { 'content-type': type },
      ...(typeof init.body === 'string' ? { body: init.body } : {}),
      ...(init.body instanceof FormData && files !== undefined ? { form: init.body, files } : {}),
      input,
      signal: over.signal,
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'late'>(done => {
      timer = setTimeout(() => done('late'), wait);
    });
    try {
      const answer = await Promise.race([(async () => ({ value: await make(held)(asked) }))(), late]);
      if (answer === 'late') throw new GatewayProblem(504, `The call "${name}" did not answer within ${wait} milliseconds.`);
      return new Response(answer.value === undefined ? '' : JSON.stringify(answer.value), { status: 200 });
    } catch (problem) {
      if (problem instanceof GatewayProblem) throw problem;
      // Only a refusal's status is read. What else the error says may hold the API's own words, so it goes no further.
      const status = typeof problem === 'object' && problem !== null ? (problem as { status?: unknown }).status : undefined;
      if (typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599) return new Response(null, { status });
      log(`gateway: the connector for ${name} failed`);
      throw new GatewayProblem(502, `The call "${name}" failed at the gateway.`);
    } finally {
      clearTimeout(timer);
      over.abort();
    }
  };

  const forward = async (name: string, call: Call, input: Readonly<Record<string, unknown>>, token: string | undefined, gone: () => boolean): Promise<Response> => {
    const built = build(name, call, input, token);
    const connector = call.backend.api === undefined ? undefined : connectors.get(call.backend.api);
    if (connector !== undefined) return connect(connector, name, call, built, gone);
    const { url, init } = built;
    const wait = call.wait ?? DEFAULT_WAIT;
    try {
      return await send(url, { ...init, signal: AbortSignal.timeout(wait) });
    } catch {
      throw new GatewayProblem(504, `The call "${name}" did not answer within ${wait} milliseconds.`);
    }
  };

  /** The API's answer, passed on as JSON only. Its headers, cookies included, never reach the page. */
  const answerOf = async (reply: Reply, name: string, upstream: Response): Promise<Response> => {
    if (upstream.status >= 300 && upstream.status < 400) return reply(502, { error: `The API for "${name}" tried to send the call elsewhere. The gateway does not follow.` });
    if (!upstream.ok) return reply(upstream.status >= 500 ? 502 : upstream.status, { error: `The API answered "${name}" with ${upstream.status}.`, status: upstream.status });
    let body: unknown;
    try {
      // A success with no body, such as a 204, is an empty answer.
      const text = await upstream.text();
      body = text === '' ? {} : JSON.parse(text);
    } catch {
      return reply(502, { error: `The API's answer to "${name}" was not JSON.` });
    }
    return reply(200, body);
  };

  /** A 401, said in the log by call name and why. Never the session. */
  const refused = (json: Reply, name: string, why: string, headers: Record<string, string> = {}, error = 'signed-out'): Response => {
    log(`gateway: ${name} 401 (${why})`);
    return json(401, { error }, headers);
  };

  const filesWait = options.files?.wait ?? DEFAULT_FILES_WAIT;
  const mostFiles = options.files?.most ?? MAX_FILES;
  const filesAtOnce = options.files?.atOnce ?? DEFAULT_FILES_AT_ONCE;
  /** The calls with files that are arriving or on their way now, whose files are in memory. */
  let holding = 0;

  /**
   * Is it worth taking this visitor's files? Asked before any of them is read, so no one without a session can fill the
   * gateway's memory. The session is checked again, as for any call, once they have arrived.
   */
  const mayBring = async (request: Request, known: Call): Promise<boolean> => {
    const held = sessionOf(request);
    const adapter = held === undefined ? undefined : issuerOf(held);
    if (held === undefined || adapter === undefined || adapter !== adapterFor(contract.apis?.[known.backend.api ?? ''])) return false;
    return (await tokenOf(adapter, held.text)) !== undefined || (await renewedLately(adapter, held));
  };

  /** A call's input with its files, from the form the page sent, or why it is refused. */
  const readForm = async (request: Request, known: Call, name: string): Promise<{ readonly input: Record<string, unknown> } | { readonly status: number; readonly error: string }> => {
    const bytes = await readBytes(request, mostFiles, filesWait);
    if (bytes === 'too-large') return { status: 413, error: `The files are too large. The most is ${mostFiles} bytes in one call.` };
    if (bytes === 'too-slow') return { status: 408, error: 'The files took too long to arrive.' };
    let form: FormData;
    let input: unknown;
    try {
      form = await new Response(bytes, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData();
      const written = form.get('input');
      input = written === null ? {} : JSON.parse(String(written));
    } catch {
      return { status: 400, error: 'The body must be a form with the part "input", in JSON, and a part "files.<field>" for each file.' };
    }
    if (typeof input !== 'object' || input === null || Array.isArray(input)) return { status: 400, error: 'The input must be an object of fields.' };
    const out: Record<string, unknown> = { ...input };
    const wanted = fileFields(known.takes);
    for (const part of new Set(form.keys())) {
      if (part === 'input') continue;
      const field = part.startsWith('files.') ? part.slice('files.'.length) : '';
      if (!wanted.includes(field)) return { status: 400, error: `The call "${name}" takes no file in the part ${JSON.stringify(part.slice(0, 80))}.` };
      const given = form.getAll(part);
      out[field] = known.takes?.properties?.[field]?.type === 'array' || given.length > 1 ? given : given[0];
    }
    return { input: out };
  };

  const call = async (request: Request, name: string): Promise<Response> => {
    const json = replyTo(request);
    if (request.method !== 'POST') return json(405, { error: 'Calls are made with POST.' }, { allow: 'POST' });
    const known = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
    if (known === undefined || fileFields(known.takes).length === 0) return carry(request, name);
    // Another site could send a form with no question asked first, so one is taken only with a header it could not add.
    const type = (request.headers.get('content-type') ?? '').toLowerCase();
    if (!type.startsWith('multipart/form-data') || request.headers.get(FILES_HEADER) !== '1') return json(415, { error: `Send this call as a form, with the header "${FILES_HEADER}: 1".` });
    if (holding >= filesAtOnce) return json(503, { error: 'Too many files are on their way. Try again in a moment.' }, { 'retry-after': '5' });
    holding += 1;
    try {
      return await carry(request, name);
    } finally {
      holding -= 1;
    }
  };

  /** Why this input is not one the call takes, or undefined when it is. */
  const inputFault = (name: string, known: Call, input: unknown): string | undefined => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) return 'The input must be an object of fields.';
    if (known.takes === undefined) return Object.keys(input).length > 0 ? `The call "${name}" takes nothing.` : undefined;
    const named = known.takes.properties ?? {};
    const unknown = Object.keys(input).filter(field => !Object.hasOwn(named, field));
    if (unknown.length > 0) return `The call "${name}" does not take ${unknown.map(field => JSON.stringify(field)).join(', ')}.`;
    const issues = validate(input, known.takes, name);
    return issues.length > 0 ? `The input of "${name}" does not fit what it takes: ${issues.slice(0, 3).join('; ')}.` : undefined;
  };

  /** Carries out one call: reads its input, adds the token, and answers with what the API said. */
  const carry = async (request: Request, name: string): Promise<Response> => {
    const json = replyTo(request);
    const withFiles = Object.hasOwn(contract.calls, name) && fileFields(contract.calls[name]?.takes).length > 0;
    if (!withFiles && !(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return json(415, { error: 'Send the input as JSON.' });
    const known = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
    if (known === undefined) return json(404, { error: `There is no call named "${name}".` });
    const source = sourceOf(contract, known);
    // Only calls whose API names a session source come here. A public call is made by the page itself, as it always was.
    if (source === 'none') return json(404, { error: `The call "${name}" does not go through the gateway.` });
    if (options.only !== undefined && (!options.only.sources.includes(source) || known.backend.method === undefined || !options.only.methods.includes(known.backend.method))) {
      return json(403, { error: `The call "${name}" cannot go through this gateway. It forwards only ${options.only.methods.join(', ')} calls to ${options.only.sources.join(', ')} APIs.` });
    }
    // A site token is the site's, not a visitor's: anyone who reaches the gateway can use it. So it only reads (IR656).
    if (source === 'site-token' && !isRead(known)) return json(403, { error: `The call "${name}" does more than read, and its API takes the site's own token. Only calls that read go with a site token.` });
    // A page that needs a signed-in visitor is held here as well as in the page: its calls need a session (0060).
    if (registry && needSession.has(name)) return refused(json, name, 'the registry has no visitor');
    let input: unknown;
    if (withFiles) {
      try {
        if (!(await mayBring(request, known))) return refused(json, name, 'no session, and files are taken only in one');
      } catch (problem) {
        if (problem instanceof GatewayProblem) return json(problem.status, { error: problem.message });
        throw problem;
      }
      const read = await readForm(request, known, name);
      if ('error' in read) return json(read.status, { error: read.error }, read.status === 400 ? {} : { connection: 'close' });
      input = read.input;
    } else {
      // The length a caller says is not trusted: the body is counted as it arrives, and cut off once it passes the most or takes too long.
      const text = await readLimited(request, MAX_INPUT, options.bodyWait ?? DEFAULT_BODY_WAIT);
      if (text === 'too-large') return json(413, { error: `The input is too large. The most is ${MAX_INPUT} bytes.` }, { connection: 'close' });
      if (text === 'too-slow') return json(408, { error: 'The input took too long to arrive.' }, { connection: 'close' });
      let parsed: unknown;
      try {
        parsed = text === '' ? {} : JSON.parse(text);
      } catch {
        return json(400, { error: 'The body must be JSON such as { "input": { } }.' });
      }
      const given = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as { input?: unknown }).input : undefined;
      input = given === undefined || given === null ? {} : given;
    }
    const fault = inputFault(name, known, input);
    if (fault !== undefined) return json(400, { error: fault });
    const fields = input as Readonly<Record<string, unknown>>;
    const api = known.backend.api === undefined ? undefined : contract.apis?.[known.backend.api];
    const held = sessionOf(request);
    noteShown(held);
    const signOut = held?.fromCookie === true ? { 'set-cookie': clearSessionCookie({ cookie }) } : {};
    /** The session a refresh made for this call, once there is one. */
    let madeAnew: string | undefined;
    /** The adapter this call's session goes to, once that is known. */
    let goesTo: SessionAdapter | undefined;
    const mine: Underway = { gone: false, keys: new Set() };
    /** Signed out here: the session the call came with, or one it was renewed to, by this call or another. */
    const gone = (): boolean => mine.gone || goesTo !== undefined && held !== undefined && (isEnded(goesTo, held.text) || (madeAnew !== undefined && isEnded(goesTo, madeAnew)));
    const goneReply = (): Response => refused(json, name, 'signed out while the call was on its way');
    /**
     * Every answer made from what the API or an adapter said goes out here. It is checked and written in one step, with
     * nothing awaited between: nothing of it is given, and no cookie is set, once the session was signed out. Otherwise the
     * cookie of a session renewed for this call goes with it, a failure too.
     */
    const reply: Reply = (status, body, headers = {}) => {
      if (gone()) return goneReply();
      const renewed = madeAnew === undefined ? {} : { 'set-cookie': sessionCookie(madeAnew, { cookie, ...(held?.issuer === undefined ? {} : { adapter: held.issuer }), ...(options.maxAge === undefined ? {} : { maxAge: options.maxAge }) }) };
      return json(status, body, { ...headers, ...renewed });
    };
    /**
     * The answer to a session renewed a moment ago, or `undefined` when it was not. It is told to try again, so the browser
     * sends the cookie the refresh set. It is never given the new session, and nothing is refreshed or ended a second time.
     */
    const late = async (adapter: SessionAdapter | undefined): Promise<Response | undefined> => {
      if (adapter === undefined || held === undefined || !(await renewedLately(adapter, held))) return undefined;
      const shown = shownRotated(adapter, held.text);
      if (shown >= THEFT_SHOWINGS) {
        // A browser shows a rotated session once or twice, for calls already on their way. More is someone else holding a
        // copy: the session is ended at the adapter, which for a provider that rotates ends the family it belongs to.
        log(`gateway: ${name} 401 (likely theft: a session ${nameOf(adapter)} renewed was shown ${shown} times since)`);
        await endOnce(adapter, held.text);
        return refused(json, name, 'a renewed session shown again and again', signOut);
      }
      log(`gateway: ${name} ${RETRY_STATUS} (a session ${nameOf(adapter)} just renewed; told to retry)`);
      return json(RETRY_STATUS, { error: 'retry' }, { 'ir-retry': 'once' });
    };

    try {
      if (source === 'site-token') {
        // A page that needs a visitor gives nothing to a session signed out while the call was on its way.
        if (needSession.has(name)) goesTo = held === undefined ? undefined : issuerOf(held);
        if (goesTo !== undefined && held !== undefined) follow(mine, keyOf(goesTo, held.text));
        if (needSession.has(name) && !(await signedIn(held))) return (await late(goesTo)) ?? refused(json, name, 'not signed in');
        if (gone()) return goneReply();
        const token = api?.session?.token === undefined ? undefined : value(api.session.token, `the token of "${known.backend.api ?? ''}"`);
        const upstream = await forward(name, known, fields, token, gone);
        log(`gateway: ${name} ${upstream.status}`);
        // A site token the API refuses is the site's to fix. The visitor stays signed in.
        if (upstream.status === 401) return reply(502, { error: `The API refused the site's token for "${name}".` });
        return await answerOf(reply, name, upstream);
      }
      if (!VISITOR_SOURCES.includes(source)) return json(404, { error: `The call "${name}" does not go through the gateway.` });
      const adapter = adapterFor(api);
      if (adapter === undefined) return json(500, { error: `The gateway has no adapter for "${name}".` });
      if (held === undefined) return refused(json, name, 'no session');
      // The session goes only to the adapter that issued it, never to another to try.
      if (issuerOf(held) !== adapter) return refused(json, name, 'the session is not this API\'s');
      goesTo = adapter;
      follow(mine, keyOf(adapter, held.text));
      // A signed-in page's call needs a session an adapter has checked. A session passed through as it is proves nothing.
      if (needSession.has(name) && !(await signedIn(held))) return (await late(adapter)) ?? refused(json, name, 'not signed in');
      const token = await tokenOf(adapter, held.text);
      // A session the adapter does not know never clears the cookie: the browser may hold a newer one than this call sent.
      if (token === undefined) return (await late(adapter)) ?? refused(json, name, 'not signed in');
      // Signed out while the session was being checked: nothing is sent.
      if (gone()) return goneReply();
      const first = await forward(name, known, fields, token, gone);
      // The API refused this session: what was known about it is not trusted any longer.
      if (first.status === 401 || first.status === 403) forgetChecks(adapter, held.text);
      if (first.status !== 401) {
        log(`gateway: ${name} ${first.status}`);
        return await answerOf(reply, name, first);
      }
      forgetChecks(adapter, held.text);
      // A caller that is not a browser holds its own session: it is told it ran out, and renews it itself.
      if (!held.fromCookie) return refused(json, name, 'the bearer session ran out', {}, 'expired');
      // Rotated a moment ago by a refresh this call was not waiting on.
      if (!refreshes.has(keyOf(adapter, held.text))) {
        const answer = await late(adapter);
        if (answer !== undefined) return answer;
      }
      // A session signed out is never renewed.
      if (gone()) return goneReply();
      // Refused once: refresh once and try once more. Calls refused at the same moment share one refresh. Never a second, so it can never loop.
      const renewed = (await refreshOnce(adapter, held.text))?.session;
      if (renewed === undefined) {
        // Another copy may have renewed it while this one asked: then there is nothing to end.
        const answer = await late(adapter);
        if (answer !== undefined) return answer;
      } else madeAnew = renewed;
      if (gone()) return goneReply();
      const again = renewed === undefined ? undefined : await tokenOf(adapter, renewed);
      if (gone()) return goneReply();
      const second = again === undefined ? undefined : await forward(name, known, fields, again, gone);
      if (gone()) return goneReply();
      if (second !== undefined && second.status !== 401 && renewed !== undefined) {
        log(`gateway: ${name} ${second.status} after one refresh`);
        return await answerOf(reply, name, second);
      }
      await endOnce(adapter, renewed ?? held.text);
      return refused(json, name, 'refused after one refresh', signOut);
    } catch (problem) {
      if (problem instanceof GatewayProblem) return reply(problem.status, { error: problem.message });
      log(`gateway: ${name} failed`);
      return reply(502, { error: `The call "${name}" failed at the gateway.` });
    } finally {
      unfollow(mine);
    }
  };

  /** How many streams each visitor, or each caller of a public one, has open, and how many there are. */
  const streaming = new Map<string, number>();
  let streamsOpen = 0;

  /**
   * Holds one call's answer live for one page (0159). The session is checked as for a call, and again while it is open. It is
   * never renewed here: a stream that meets a refused token ends, and the page asks the call, which renews it.
   */
  const stream = async (request: Request, name: string): Promise<Response> => {
    const json = replyTo(request);
    if (request.method !== 'POST') return json(405, { error: 'Streams are opened with POST.' }, { allow: 'POST' });
    if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return json(415, { error: 'Send the input as JSON.' });
    const open = streams.get(name);
    const known = Object.hasOwn(contract.calls, name) ? contract.calls[name] : undefined;
    if (open === undefined || known === undefined) return json(404, { error: `The gateway holds no stream for "${name}".` });
    const text = await readLimited(request, MAX_INPUT, options.bodyWait ?? DEFAULT_BODY_WAIT);
    if (text === 'too-large') return json(413, { error: `The input is too large. The most is ${MAX_INPUT} bytes.` }, { connection: 'close' });
    if (text === 'too-slow') return json(408, { error: 'The input took too long to arrive.' }, { connection: 'close' });
    let input: unknown;
    try {
      input = (JSON.parse(text === '' ? '{}' : text) as { input?: unknown } | null)?.input ?? {};
    } catch {
      return json(400, { error: 'The body must be JSON such as { "input": { } }.' });
    }
    const fault = inputFault(name, known, input);
    if (fault !== undefined) return json(400, { error: fault });

    const api = known.backend.api === undefined ? undefined : contract.apis?.[known.backend.api];
    const own = sourceOf(contract, known) === 'site-token';
    const shown = own && !needSession.has(name) ? undefined : sessionOf(request);
    const adapter = shown === undefined ? undefined : issuerOf(shown);
    try {
      let token = own && api?.session?.token !== undefined ? value(api.session.token, `the token of "${known.backend.api ?? ''}"`) : undefined;
      let who = `caller\u0000${addressGroup(clientOf?.(request) ?? '')}`;
      if (!own || needSession.has(name)) {
        // The pass-through proves nothing, and a session goes only to the adapter that issued it.
        if (shown === undefined || adapter === undefined || adapter === passThrough || (!own && adapter !== adapterFor(api))) return refused(json, name, 'no session for a stream');
        const found = await tokenOf(adapter, shown.text);
        if (found === undefined) {
          if (await renewedLately(adapter, shown)) return json(RETRY_STATUS, { error: 'retry' }, { 'ir-retry': 'once' });
          return refused(json, name, 'not signed in');
        }
        if (!own) token = found;
        who = `visitor\u0000${(await subjectOf(adapter, shown.text)) ?? ''}`;
        // Signed out, or renewed, while it was asked about. Nothing is awaited from here to the stream.
        if (isEnded(adapter, shown.text)) return refused(json, name, 'signed out while a stream was opening');
      }
      const built = build(name, known, input as Readonly<Record<string, unknown>>, token);
      const mine = streaming.get(who) ?? 0;
      if (streamsOpen >= (options.streaming?.atOnce ?? STREAMS_AT_ONCE)) return json(503, { error: 'Too many streams are open. Try again in a while.' }, { 'retry-after': '30' });
      if (mine >= (options.streaming?.each ?? STREAMS_EACH)) return json(429, { error: 'Too many streams are open for this visitor.' }, { 'retry-after': '30' });
      streamsOpen += 1;
      streaming.set(who, mine + 1);

      let refusedToken = false;
      const underWay: Underway = { gone: false, keys: new Set(), end: why => opened.end(why) };
      const gone = (): boolean => underWay.gone;
      /** Nothing waits for ever: the backend has the call's own `wait` to answer. */
      const late = setTimeout(() => opened.end('failed'), known.wait ?? DEFAULT_WAIT);
      const opened: HeldStream = holdStream({
        open: signal => {
          const ask = heldSend(name, known, built, gone, signal);
          const asking: GatewaySend = async (to, init) => {
            const answer = await ask(to, init);
            clearTimeout(late);
            if (answer.status === 401 || answer.status === 403) {
              refusedToken = true;
              if (!own && adapter !== undefined && shown !== undefined) forgetChecks(adapter, shown.text);
            }
            return answer;
          };
          return open(asking, { name, ...(known.backend.api === undefined ? {} : { api: known.backend.api }), method: built.init.method, url: built.url, headers: {}, ...(typeof built.init.body === 'string' ? { body: built.init.body } : {}), input: built.input, signal });
        },
        ...(adapter === undefined || shown === undefined ? {} : { good: async () => (await tokenOf(adapter, shown.text)) !== undefined }),
        gone,
        refused: () => refusedToken,
        recheck: options.streaming?.recheck ?? STREAM_RECHECK,
        life: options.streaming?.life ?? STREAM_LIFE,
        done: why => {
          clearTimeout(late);
          unfollow(underWay);
          streamsOpen -= 1;
          const left = (streaming.get(who) ?? 1) - 1;
          if (left > 0) streaming.set(who, left);
          else streaming.delete(who);
          log(`gateway: ${name} stream ended (${why})`);
        },
      });
      if (adapter !== undefined && shown !== undefined) follow(underWay, keyOf(adapter, shown.text));
      log(`gateway: ${name} stream open`);
      return new Response(opened.body, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no', 'x-content-type-options': 'nosniff', ...corsFor(request) } });
    } catch (problem) {
      if (problem instanceof GatewayProblem) return json(problem.status, { error: problem.message });
      log(`gateway: ${name} stream failed`);
      return json(502, { error: `The stream of "${name}" failed at the gateway.` });
    }
  };

  /** A browser always says where a call comes from. A gateway that reads cookies answers its own site, and the origins it was given, only. */
  const sameSite = (request: Request): boolean => {
    const origin = request.headers.get('origin');
    return origin === null || origin === new URL(request.url).origin || otherOrigin(request) !== undefined;
  };

  return {
    forget(session) {
      for (const key of [...checks.keys()]) if (key.endsWith(`\u0000${session}`)) checks.delete(key);
      for (const key of underway.keys()) if (key.endsWith(`\u0000${session}`)) endUnderway(key);
      for (const key of [...rotated.keys()]) if (key.endsWith(`\u0000${session}`)) rotated.delete(key);
    },
    owns(url) {
      const path = new URL(url, 'http://localhost').pathname;
      return path === prefix || path.startsWith(`${prefix}/`);
    },
    async handle(request) {
      const json = replyTo(request);
      const path = new URL(request.url).pathname;
      if (!this.owns(path)) return json(404, { error: 'Nothing is served at this address.' });
      // The registry's gateway takes no cookie, so any site may call it. A site's own gateway answers its own pages only.
      // Refused before it is counted, so another site's page cannot spend a visitor's share.
      if (!registry && !sameSite(request)) {
        let host = 'an unreadable origin';
        try {
          host = new URL(request.headers.get('origin') ?? '').host;
        } catch {
          // The host is all that is said.
        }
        log(`gateway: refused a call from ${host} (403)`);
        return json(403, { error: 'This gateway answers its own site only.' });
      }
      // Every route counts against the caller, before anything is read, checked or sent.
      if (over(request)) return json(429, { error: 'Too many calls. Wait a little and try again.' }, { 'retry-after': '30' });
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...corsFor(request), 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': `content-type, ${FILES_HEADER}`, 'access-control-max-age': '600' } });
      const rest = path.slice(prefix.length);
      const named = /^\/(call|stream)\/([^/]+)$/.exec(rest);
      if (named?.[2] !== undefined && (named[1] === 'call' || streams.size > 0)) {
        let name: string;
        try {
          name = decodeURIComponent(named[2]);
        } catch {
          return json(404, { error: 'There is no such call.' });
        }
        return named[1] === 'call' ? call(request, name) : stream(request, name);
      }
      if (registry) return json(404, { error: 'Nothing is served at this address.' });
      if (rest === '/session') {
        if (request.method !== 'GET') return json(405, { error: 'Ask with GET.' }, { allow: 'GET' });
        const held = sessionOf(request);
        noteShown(held);
        try {
          const adapter = await whoKnows(held);
          if (adapter === undefined || held === undefined) {
            const issuer = held === undefined ? undefined : issuerOf(held);
            // Renewed a moment ago: the browser has a newer cookie, or is about to. Asking is not counted as a showing.
            if (held !== undefined && issuer !== undefined && (await renewedLately(issuer, held))) return json(RETRY_STATUS, { error: 'retry' }, { 'ir-retry': 'once' });
            return json(200, { signedIn: false });
          }
          const subject = isEnded(adapter, held.text) ? undefined : await subjectOf(adapter, held.text);
          // Signed out while it was asked.
          if (isEnded(adapter, held.text)) return json(200, { signedIn: false });
          return json(200, { signedIn: true, ...(subject === undefined ? {} : { subject }) });
        } catch (problem) {
          if (problem instanceof GatewayProblem) return json(problem.status, { error: problem.message });
          log('gateway: the session ask failed');
          return json(503, { error: 'Sign-in cannot be checked just now. Try again in a moment.' });
        }
      }
      if (rest === '/live-ticket' && options.live !== undefined) {
        if (request.method !== 'POST') return json(405, { error: 'Ask for a code with POST.' }, { allow: 'POST' });
        try {
          return json(200, { ticket: await askLiveTicket(options.live.registry, options.live.key, AbortSignal.timeout(TICKET_WAIT), send) });
        } catch (problem) {
          // Only our own words are said: what else an error holds may name the key.
          const why = problem instanceof Error && problem.message.startsWith('the registry answered') ? problem.message : 'the registry could not be asked';
          log(`gateway: live-ticket 502 (${why})`);
          return json(502, { error: 'The registry gave no code to follow it with.' });
        }
      }
      if (rest === '/sign-out') {
        if (request.method !== 'POST') return json(405, { error: 'Sign out with POST.' }, { allow: 'POST' });
        const held = sessionOf(request);
        // Only the adapter that issued the session is asked to end it.
        const adapter = held === undefined ? undefined : issuerOf(held);
        let ended = true;
        if (held !== undefined && adapter !== undefined) ended = await endOnce(adapter, held.text);
        else if (held !== undefined) log('gateway: sign-out cleared the cookie, but its session names no adapter and more than one could have issued it, so no session was ended. Set the cookie with sessionCookie(session, { adapter }).');
        // This browser loses its cookie either way. A session that could not be ended is said so, not hidden.
        const gone = { 'set-cookie': clearSessionCookie({ cookie }) };
        if (!ended) return json(502, { signedIn: false, ended: false, error: 'This browser is signed out, but the session could not be ended where it was made.' }, gone);
        return json(200, { signedIn: false }, gone);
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
