import { ownValue } from '@inregister/definition';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { createGateway, readLimited } from '@inregister/gateway';
import type { GatewayContract } from '@inregister/gateway';
import type { Definition, PageCard } from '@inregister/definition';
import { pinnedFetch, refusedHost, resolveHost } from './public-address.ts';
import type { Connect, Resolve } from './public-address.ts';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';
import type { SealedRecord } from './sealed.ts';

/**
 * The registry's own gateway (record 0060, decision 1), for `site-token` APIs only.
 *
 * - `POST /gateway/call/<name>`: open to any site, with no cookie. It forwards only calls the definition names, to a
 *   `site-token` API, only `GET`, only to that API's own `https` address, at most `CALLS_A_MINUTE` a minute from one caller.
 *   The address is resolved on every call, refused when it is private, loopback, link-local or a metadata address, and
 *   the connection is pinned to the address that was checked.
 * - `PUT /gateway/tokens` with `{ "secrets": { ... }, "settings": { ... } }`: a writer of this registry sets the site's
 *   token by the names the definition gives. An API's address is set only by a project's owner or the maintainer (0058).
 *   A setting that becomes an API's address later is cleared until an owner sets it as one. An owner's address is for the
 *   APIs that read it when it was set: an API that reads it later waits until an owner sets it again.
 *   `GET` lists the names that are set, never a value. `DELETE` takes them all away. `"expires"` beside them, a time such
 *   as `2027-01-31T00:00:00Z`, is when the tokens of that request stop being used and are forgotten.
 *
 * Each stored token is bound to the addresses of the APIs that use it when it was set. When any of those changes, in the
 * settings or in the definition, the token is cleared, unless the same request sets it again: a changed address never
 * receives a token that was given for another.
 *
 * Each registry has its own, and each project is a registry of its own: a token works only for the project that set it.
 * Tokens are held in this process, never written to the definition, the snapshot or `/live`, and never shown back. A
 * registry that starts again has none until they are set again, unless its owner gave `INREGISTER_TOKEN_KEY`: then they are
 * also kept as one sealed record in the store (record 0136, `sealed.ts`), and read back only when they still go where
 * they were set to go.
 */
export const CALLS_A_MINUTE = 120;
const MOST_VALUE = 4096;
const MOST_TOKENS_BODY = 16 * 1024;
/** How long after a save that failed before a request to the gateway tries it again. */
const SAVE_AGAIN_MS = 30_000;
/** A time with its zone said, so it means one moment everywhere. */
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Who is asking: any writer of this registry, and whether they are its owner or the maintainer. */
export interface GatewayAccess {
  readonly writer: boolean;
  readonly owner: boolean;
}

export interface RegistryGateway {
  /** Answers a request under `/gateway`. */
  handle(request: IncomingMessage, response: ServerResponse, rest: readonly string[], access: GatewayAccess): Promise<void>;
  /** Reads back what was kept, before the first request. With nothing kept it does nothing. */
  open(): Promise<void>;
  /** Waits until what was set is saved, and tries once more what could not be. */
  close(): Promise<void>;
}

interface HeldToken {
  readonly value: string;
  readonly binding: string;
  /** When it stops being used, in milliseconds since 1970. */
  readonly expires?: number;
}

/** What one gateway holds, as its sealed record keeps it. */
interface Held {
  readonly secrets: readonly (readonly [string, HeldToken])[];
  readonly settings: readonly (readonly [string, string])[];
  readonly addresses: readonly (readonly [string, readonly string[]])[];
}

/** Reads a record's text back. `undefined` for anything that is not whole: nothing of it is used then. */
function heldFrom(text: string): Held | undefined {
  const pairs = (value: unknown, good: (item: unknown) => boolean): boolean => Array.isArray(value) && value.every(item => Array.isArray(item) && item.length === 2 && typeof item[0] === 'string' && good(item[1]));
  const token = (value: unknown): boolean => {
    const one = (value ?? {}) as Partial<Record<keyof HeldToken, unknown>>;
    return typeof one.value === 'string' && typeof one.binding === 'string' && (one.expires === undefined || typeof one.expires === 'number');
  };
  try {
    const read = JSON.parse(text) as Record<string, unknown> | null;
    if (read?.['v'] !== 1) return undefined;
    if (!pairs(read['secrets'], token) || !pairs(read['settings'], item => typeof item === 'string')) return undefined;
    if (!pairs(read['addresses'], item => Array.isArray(item) && item.every(api => typeof api === 'string'))) return undefined;
    return read as unknown as Held;
  } catch {
    return undefined;
  }
}

const NO_SUCH_CALL = JSON.stringify({ error: 'There is no such call.' });
/**
 * The one answer for a call that is not there: the same bytes whether the project, or only the call, is unknown, so the
 * answer never tells which projects exist.
 */
export function noSuchCall(response: ServerResponse): void {
  response.writeHead(404, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', 'content-length': String(Buffer.byteLength(NO_SUCH_CALL)) });
  response.end(NO_SUCH_CALL);
}

/** What the gateway needs of a definition: names only. */
export function gatewayContractOf(definition: Definition): GatewayContract {
  const pages: Record<string, { needs?: string; data?: Record<string, { call: string }> }> = {};
  for (const card of Object.values(definition.entries)) {
    if (card.level !== 'page') continue;
    const page = card as PageCard;
    pages[page.name] = { ...(page.needs === undefined ? {} : { needs: page.needs }), data: Object.fromEntries(Object.entries(page.data ?? {}).map(([key, item]) => [key, { call: item.call }])) };
  }
  return { calls: definition.contract.calls, apis: definition.contract.apis ?? {}, pages, providers: Object.keys(definition.providers ?? {}) };
}

interface Provided {
  readonly $secret?: string;
  readonly $setting?: string;
}
const providedOf = (value: unknown): Provided => (typeof value === 'object' && value !== null ? (value as Provided) : {});

/** The `site-token` APIs that read each address setting. */
function addressReaders(definition: Definition): Map<string, string[]> {
  const readers = new Map<string, string[]>();
  for (const [name, api] of Object.entries(definition.contract.apis ?? {})) {
    const base = api.session?.source === 'site-token' ? providedOf(api.base).$setting : undefined;
    if (typeof base === 'string') readers.set(base, [...(readers.get(base) ?? []), name]);
  }
  return readers;
}

/** The secret and setting names a `site-token` API of this definition uses: the only names the registry takes a value for. */
export function siteTokenNames(definition: Definition): { secrets: Set<string>; settings: Set<string>; bases: Set<string> } {
  const secrets = new Set<string>();
  const settings = new Set<string>();
  const bases = new Set<string>();
  const add = (value: unknown): void => {
    const provided = providedOf(value);
    if (typeof provided.$secret === 'string') secrets.add(provided.$secret);
    if (typeof provided.$setting === 'string') settings.add(provided.$setting);
  };
  const apis = definition.contract.apis ?? {};
  for (const [name, api] of Object.entries(apis)) {
    if (api.session?.source !== 'site-token') continue;
    add(api.session.token);
    add(api.base);
    const base = providedOf(api.base).$setting;
    if (typeof base === 'string') bases.add(base);
    for (const value of Object.values(api.headers ?? {})) add(value);
    for (const call of Object.values(definition.contract.calls)) {
      if (call.backend.api !== name) continue;
      for (const value of Object.values(call.headers ?? {})) add(value);
      for (const value of Object.values(call.fixed ?? {})) add(value);
    }
  }
  return { secrets, settings, bases };
}

/**
 * The fields of a call card the token binding leaves out: words and what the answer looks like, which the gateway never
 * reads to make the request. Every other field is bound, so a field the gateway reads now or later is bound without
 * anyone adding it here. A test watches every field the gateway reads and fails if one is in this list.
 *
 * What the gateway reads today, for the record: `backend.api`, `backend.method` and `backend.path` (where it goes),
 * `takes` (which input fields are sent), `fixed` (values that win over the input), `headers`, and `wait`; and of the
 * API, `base`, `headers` and `session` (`source`, `token`, `header`, `prefix`).
 */
export const UNBOUND_CALL_FIELDS: readonly string[] = ['purpose', 'returns', 'fresh', 'changes'];
/** The fields of an API card the token binding leaves out. */
export const UNBOUND_API_FIELDS: readonly string[] = ['purpose'];

/**
 * A value as the binding holds it, every key kept, in order at every depth. Each node is tagged by what it is, so no
 * value a writer types can look like another: a list `{ l }`, an object `{ o }`, anything else `{ v }`. An object that
 * names a setting also carries the setting's value as it stands (`s`); a secret is held by its name only, never its value.
 */
function canonical(value: unknown, settings: ReadonlyMap<string, string>): unknown {
  if (Array.isArray(value)) return { l: value.map(item => canonical(item, settings)) };
  if (typeof value !== 'object' || value === null) return { v: value ?? null };
  const record = value as Record<string, unknown>;
  const o = Object.fromEntries(
    Object.keys(record)
      .sort()
      .map(key => [key, canonical(ownValue(record, key), settings)]),
  );
  return typeof record['$setting'] === 'string' ? { o, s: settings.get(record['$setting']) ?? null } : { o };
}

/** Does this secret appear anywhere in these cards, at any depth? */
function usesSecret(value: unknown, secret: string): boolean {
  if (Array.isArray(value)) return value.some(item => usesSecret(item, secret));
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return record['$secret'] === secret || Object.values(record).some(item => usesSecret(item, secret));
}

/** A card without the fields the binding leaves out. */
function bound(card: object, unbound: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(card).filter(([field]) => !unbound.includes(field)));
}

/**
 * Where a secret goes and what it is used to ask: each API that uses it, and every call to that API, each card whole
 * but for UNBOUND_*_FIELDS, with each setting by its value as it stands. A token is bound to this when it is set; any
 * change to any of it clears the token, so a writer cannot widen what it reads, what it sends or where it goes without
 * the token being given again (0060).
 */
function bindingOf(definition: Definition, secret: string, settings: ReadonlyMap<string, string>): string {
  const uses: string[] = [];
  for (const [name, api] of Object.entries(definition.contract.apis ?? {})) {
    const calls = Object.entries(definition.contract.calls).filter(([, call]) => call.backend.api === name);
    if (!usesSecret([api, ...calls.map(([, call]) => call)], secret)) continue;
    uses.push(JSON.stringify(canonical({ api: name, card: bound(api, UNBOUND_API_FIELDS), calls: Object.fromEntries(calls.map(([callName, call]) => [callName, bound(call, UNBOUND_CALL_FIELDS)])) }, settings)));
  }
  return uses.sort().join('\n');
}

/**
 * Is this a call the registry's gateway makes: one the definition names, to a site-token API, that only reads? Everything
 * else answers `noSuchCall`, the same bytes as a call or a project that is not there.
 */
export function isRegistryGatewayCall(definition: Definition, name: string): boolean {
  const call = Object.hasOwn(definition.contract.calls, name) ? definition.contract.calls[name] : undefined;
  const api = call?.backend.api === undefined ? undefined : ownValue(definition.contract.apis, call.backend.api);
  return call !== undefined && api?.session?.source === 'site-token' && call.backend.method === 'GET';
}

export interface RegistryGatewayOptions {
  readonly definition: () => Definition;
  readonly behindProxy?: boolean;
  readonly log?: (line: string) => void;
  /** Where what is set is kept past a restart, sealed (record 0136). Left out, it is held in memory only. */
  readonly kept?: SealedRecord;
  /** For tests: the clock. */
  readonly now?: () => number;
  /** How a host is resolved. A test gives a stand-in; the default asks DNS. */
  readonly resolve?: Resolve;
  /** How the checked address is called. A test gives a stand-in; the default is HTTPS pinned to that address. */
  readonly connect?: Connect;
}

export function createRegistryGateway(options: RegistryGatewayOptions): RegistryGateway {
  const log = options.log ?? ((): void => undefined);
  const resolve = options.resolve ?? resolveHost;
  const fetchPinned = pinnedFetch(resolve, options.connect);
  const now = options.now ?? Date.now;
  const { kept } = options;
  const secrets = new Map<string, HeldToken>();
  const settings = new Map<string, string>();
  /**
   * The settings an owner set while an API used them as its address, so the address was checked, each with the APIs that
   * read it then. No other value is an address, and no other API is sent there.
   */
  const addresses = new Map<string, Set<string>>();
  /** The APIs already said to be waiting, so the log says each once. */
  const waiting = new Set<string>();
  const rate = new RateWindow(CALLS_A_MINUTE, 60_000);

  const say = (response: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', ...extra });
    response.end(JSON.stringify(body));
  };

  /** Saves happen one at a time, in order. */
  let saving: Promise<unknown> = Promise.resolve();
  /** Is there something held that is not saved yet? */
  let unsaved = false;
  let triedAt = 0;
  const held = (): string => JSON.stringify({ v: 1, secrets: [...secrets], settings: [...settings], addresses: [...addresses].map(([name, apis]) => [name, [...apis]]) });
  /** Saves what is held now, sealed. False when it could not be: it is then tried again later, and what is held still works. */
  const keep = (): Promise<boolean> => {
    if (kept === undefined) return Promise.resolve(true);
    unsaved = true;
    const job = saving.then(async () => {
      // An earlier save in the line may have taken this change with it.
      if (!unsaved) return true;
      // Before the write, so a change made while it runs is seen as unsaved.
      unsaved = false;
      triedAt = now();
      try {
        await (secrets.size === 0 && settings.size === 0 ? kept.drop() : kept.write(held()));
        return true;
      } catch (problem) {
        unsaved = true;
        log(`gateway: what is set for "${kept.name}" could NOT be saved, and will be tried again: ${problem instanceof Error ? problem.message : String(problem)}`);
        return false;
      }
    });
    saving = job;
    return job;
  };

  /**
   * Clears every token whose time is over, every address no owner set as one, then every token whose APIs or addresses
   * changed since it was set. Says which of the last, by name. Any writer may change an API (0127), so a value set as an ordinary setting must not become an
   * address because an API now names it (0058).
   */
  const unbindChanged = (definition: Definition, spared: ReadonlySet<string> = new Set()): string[] => {
  const unbindChanged = (definition: Definition, justSet: ReadonlySet<string> = new Set()): string[] => {
    let touched = false;
    let over = 0;
    for (const [name, stored] of secrets) {
      if (stored.expires === undefined || stored.expires > now()) continue;
      secrets.delete(name);
      over += 1;
    }
    if (over > 0) log(`gateway: ${over} token(s) cleared, because their time is over`);
    const readers = addressReaders(definition);
    for (const name of siteTokenNames(definition).bases) {
      const approved = addresses.get(name);
      if (approved === undefined) {
        if (settings.delete(name)) {
          touched = true;
          log(`gateway: the setting "${name}" was cleared, because an API now uses it as its address and no owner set it as one`);
        }
        continue;
      }
      const reading = readers.get(name) ?? [];
      // An API that stopped reading it, and comes back, is new to it.
      for (const api of approved) if (!reading.includes(api)) touched = approved.delete(api) || touched;
      for (const api of reading) {
        const said = `${api} ${name}`;
        if (approved.has(api)) waiting.delete(said);
        else if (settings.has(name) && !waiting.has(said)) {
          waiting.add(said);
          log(`gateway: the API "${api}" is waiting: an owner has not set "${name}" for it, so nothing is sent to it yet`);
        }
      }
    }
    const cleared: string[] = [];
    for (const [name, stored] of secrets) {
      if (spared.has(name) || bindingOf(definition, name, settings) === stored.binding) continue;
      if (justSet.has(name) || bindingOf(definition, name, settings) === stored.binding) continue;
      secrets.delete(name);
      cleared.push(name);
    }
    if (cleared.length > 0) log(`gateway: ${cleared.length} token(s) cleared, because where they go changed`);
    if (touched || over > 0 || cleared.length > 0) void keep();
    return cleared;
  };

  /** The Node request as a web Request: its address, method, headers and body, nothing else. */
  const asRequest = (request: IncomingMessage, path: string): Request => {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (value === undefined) continue;
      for (const one of Array.isArray(value) ? value : [value]) headers.append(name, one);
    }
    const method = request.method ?? 'GET';
    const body = method === 'GET' || method === 'HEAD' ? undefined : (Readable.toWeb(request) as unknown as ReadableStream<Uint8Array>);
    return new Request(`https://registry.invalid${path}`, { method, headers, ...(body === undefined ? {} : { body, duplex: 'half' }) } as RequestInit);
  };

  const tokens = async (request: IncomingMessage, response: ServerResponse, access: GatewayAccess): Promise<void> => {
    if (!access.writer) {
      request.resume();
      return say(response, 401, { error: 'Setting the gateway\'s tokens needs the write key, or a writer\'s sign-in.' }, { 'www-authenticate': 'Bearer' });
    }
    const definition = options.definition();
    const named = siteTokenNames(definition);
    unbindChanged(definition);
    const listed = (): { secrets: string[]; settings: string[]; expires?: Record<string, string> } => {
      const shown = [...secrets.keys()].filter(name => named.secrets.has(name)).sort();
      const ends = shown.flatMap(name => {
        const expires = secrets.get(name)?.expires;
        return expires === undefined ? [] : [[name, new Date(expires).toISOString()] as const];
      });
      return { secrets: shown, settings: [...settings.keys()].filter(name => named.settings.has(name)).sort(), ...(ends.length === 0 ? {} : { expires: Object.fromEntries(ends) }) };
    };
    const notSaved = (): void => say(response, 503, { error: 'This is done here, but it could not be saved, so a restart would undo it. Send it again.', ...listed() });
    if (request.method === 'GET') return say(response, 200, listed());
    if (request.method === 'DELETE') {
      request.resume();
      // Taking every value away takes the addresses too, which only the owner sets.
      if (!access.owner) return say(response, 403, { error: "Only the project's owner or the maintainer may take every value away, the addresses included." });
      secrets.clear();
      settings.clear();
      addresses.clear();
      log('gateway: every token was taken away');
      // Said only once the kept copy is gone too: a token taken away must not come back with a restart.
      if (!(await keep())) return notSaved();
      return say(response, 200, { secrets: [], settings: [] });
    }
    if (request.method !== 'PUT') {
      request.resume();
      return say(response, 405, { error: 'GET, PUT or DELETE.' }, { allow: 'GET, PUT, DELETE' });
    }
    const text = await readLimited(asRequest(request, '/gateway/tokens'), MOST_TOKENS_BODY);
    if (text === 'too-large') return say(response, 413, { error: 'The body is too large.' }, { connection: 'close' });
    if (text === 'too-slow') return say(response, 408, { error: 'The body took too long to arrive.' }, { connection: 'close' });
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return say(response, 400, { error: 'Send JSON such as { "secrets": { "cms.token": "..." }, "settings": { "cms.url": "https://..." } }.' });
    }
    const given = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const values = (kind: 'secrets' | 'settings'): Record<string, unknown> | string => {
      const found = given[kind];
      if (found === undefined) return {};
      if (typeof found !== 'object' || found === null || Array.isArray(found)) return `"${kind}" must be an object of names.`;
      return found as Record<string, unknown>;
    };
    const newSecrets = values('secrets');
    const newSettings = values('settings');
    if (typeof newSecrets === 'string') return say(response, 400, { error: newSecrets });
    if (typeof newSettings === 'string') return say(response, 400, { error: newSettings });

    const expires = given['expires'];
    const until = typeof expires === 'string' && TIME.test(expires) ? Date.parse(expires) : Number.NaN;
    if (expires !== undefined) {
      if (!(until > now())) return say(response, 400, { error: '"expires" must be a time still to come, with its zone, such as "2027-01-31T00:00:00Z".' });
      if (!Object.values(newSecrets).some(value => value !== null)) return say(response, 400, { error: '"expires" is for the tokens in the same request, and this one sets none.' });
    }

    // Every value is checked before any is kept, so a refused request changes nothing. A value is never said back.
    for (const [kind, entries, allowed] of [['secret', newSecrets, named.secrets], ['setting', newSettings, named.settings]] as const) {
      for (const [name, value] of Object.entries(entries)) {
        if (!allowed.has(name)) return say(response, 400, { error: `"${name}" is not a ${kind} a site-token API of this definition names.` });
        if (value !== null && (typeof value !== 'string' || value === '' || value.length > MOST_VALUE)) return say(response, 400, { error: `The value of "${name}" must be text of at most ${MOST_VALUE} characters, or null to take it away.` });
      }
    }
    for (const [name, value] of Object.entries(newSettings)) {
      if (!named.bases.has(name)) continue;
      // Where a token is sent is the owner's to say, not any writer's (0058).
      if (!access.owner) return say(response, 403, { error: `Only the project's owner or the maintainer may set "${name}", the address a token is sent to.` });
      if (value === null) continue;
      let url: URL;
      try {
        url = new URL(value as string);
      } catch {
        return say(response, 400, { error: `"${name}" is an API's address, and must be a full https:// address.` });
      }
      if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return say(response, 400, { error: `"${name}" is an API's address, and must start with https:// and hold no user name or password.` });
      const checked = await refusedHost(url.hostname, resolve);
      if ('reason' in checked) return say(response, 400, { error: `"${name}" is refused: ${checked.reason}.` });
    }

    const before = held();
    for (const [name, value] of Object.entries(newSettings)) {
      if (value === null) settings.delete(name);
      else settings.set(name, value as string);
      // Only a name that was an address when it was given went through the owner and address checks above.
      if (value !== null && named.bases.has(name)) addresses.set(name, new Set(addressReaders(definition).get(name) ?? []));
      else addresses.delete(name);
    }
    // A token is bound to where it goes as that stands now, after this request's addresses.
    for (const [name, value] of Object.entries(newSecrets)) {
      if (value === null) secrets.delete(name);
      else secrets.set(name, { value: value as string, binding: bindingOf(definition, name, settings), ...(expires === undefined ? {} : { expires: until }) });
    }
    const cleared = unbindChanged(definition, new Set(Object.keys(newSecrets)));
    log(`gateway: tokens set (${secrets.size} secret(s), ${settings.size} setting(s))`);
    if ((unsaved || held() !== before) && !(await keep())) return notSaved();
    return say(response, 200, { ...listed(), ...(cleared.length === 0 ? {} : { cleared: cleared.sort() }) });
  };

  return {
    async open() {
      if (kept === undefined) return;
      const found = await kept.read();
      const read = found.text === undefined ? undefined : heldFrom(found.text);
      if (found.unreadable === true || (found.text !== undefined && read === undefined)) {
        // Left where it is, for the key that sealed it, until tokens are set again.
        log(`gateway: the tokens kept for "${kept.name}" do not open with this INREGISTER_TOKEN_KEY, so none were read. Set them again, or start with the key they were sealed with.`);
        return;
      }
      if (read === undefined) return;
      for (const [name, stored] of read.secrets) secrets.set(name, stored);
      for (const [name, value] of read.settings) settings.set(name, value);
      for (const [name, apis] of read.addresses) addresses.set(name, new Set(apis));
      // The definition may have changed since: a token is used only where it was set to go.
      unbindChanged(options.definition());
      await saving;
      log(`gateway: ${secrets.size} token(s) and ${settings.size} setting(s) read back for "${kept.name}"`);
    },
    async close() {
      if (unsaved) await keep();
      await saving;
    },
    async handle(request, response, rest, access) {
      if (unsaved && now() - triedAt > SAVE_AGAIN_MS) void keep();
      if (rest.length === 1 && rest[0] === 'tokens') return tokens(request, response, access);
      if (rest[0] !== 'call') {
        request.resume();
        return say(response, 404, { error: 'Nothing is served at this address.' });
      }
      const definition = options.definition();
      // Anything but a site-token read, asked with POST (or its preflight), gets the same answer as a project that is not there.
      if (rest.length !== 2 || !isRegistryGatewayCall(definition, rest[1] as string) || (request.method !== 'POST' && request.method !== 'OPTIONS')) {
        request.resume();
        return noSuchCall(response);
      }
      // A token whose API or address changed since it was set is never sent.
      unbindChanged(definition);
      // The address this API reads is left out until an owner has set it for this API.
      const api = ownValue(definition.contract.calls, rest[1] as string)?.backend.api as string;
      const base = providedOf(ownValue(definition.contract.apis, api)?.base).$setting;
      const held = typeof base === 'string' && addresses.get(base)?.has(api) !== true ? [...settings].filter(([name]) => name !== base) : [...settings];
      const gateway = createGateway({
        contract: gatewayContractOf(definition),
        settings: Object.fromEntries(held),
        secrets: Object.fromEntries([...secrets].map(([name, stored]) => [name, stored.value])),
        only: { sources: ['site-token'], methods: ['GET'], https: true },
        over: () => rate.over(addressGroup(clientAddress(request, options.behindProxy === true))),
        log,
        fetch: fetchPinned,
      });
      const answer = await gateway.handle(asRequest(request, `/ir-gateway/${rest.map(encodeURIComponent).join('/')}`));
      const headers: Record<string, string> = {};
      answer.headers.forEach((value, name) => {
        headers[name] = value;
      });
      response.writeHead(answer.status, headers);
      response.end(Buffer.from(await answer.arrayBuffer()));
    },
  };
}
