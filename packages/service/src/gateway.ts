import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { createGateway, readLimited } from '@inregister/gateway';
import type { GatewayContract } from '@inregister/gateway';
import type { Definition, PageCard } from '@inregister/definition';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';

/**
 * The registry's own gateway (record 0060, decision 1), for `site-token` APIs only.
 *
 * - `POST /gateway/call/<name>`: open to any site, with no cookie. It forwards only calls the definition names, to a
 *   `site-token` API, only `GET`, only to that API's own `https` address, at most `CALLS_A_MINUTE` a minute from one caller.
 * - `PUT /gateway/tokens` with `{ "secrets": { ... }, "settings": { ... } }`: a writer of this registry sets the site's
 *   token and the API's address, by the names the definition gives. `GET` lists the names that are set, never a value.
 *   `DELETE` takes them all away.
 *
 * Each registry has its own, and each project is a registry of its own: a token works only for the project that set it.
 * Tokens are held in this process only: never written to the definition, the store, the snapshot or `/live`, and never
 * shown back. A registry that starts again has none until they are set again.
 */
export const CALLS_A_MINUTE = 120;
const MOST_VALUE = 4096;
const MOST_TOKENS_BODY = 16 * 1024;

export interface RegistryGateway {
  /** Answers a request under `/gateway`. `writer` says whether the caller may set tokens. */
  handle(request: IncomingMessage, response: ServerResponse, rest: readonly string[], writer: boolean): Promise<void>;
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

/** The secret and setting names a `site-token` API of this definition uses: the only names the registry takes a value for. */
export function siteTokenNames(definition: Definition): { secrets: Set<string>; settings: Set<string> } {
  const secrets = new Set<string>();
  const settings = new Set<string>();
  const add = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const record = value as Record<string, unknown>;
    if (typeof record['$secret'] === 'string') secrets.add(record['$secret']);
    if (typeof record['$setting'] === 'string') settings.add(record['$setting']);
  };
  const apis = definition.contract.apis ?? {};
  for (const [name, api] of Object.entries(apis)) {
    if (api.session?.source !== 'site-token') continue;
    add(api.session.token);
    add(api.base);
    for (const value of Object.values(api.headers ?? {})) add(value);
    for (const call of Object.values(definition.contract.calls)) {
      if (call.backend.api !== name) continue;
      for (const value of Object.values(call.headers ?? {})) add(value);
      for (const value of Object.values(call.fixed ?? {})) add(value);
    }
  }
  return { secrets, settings };
}

export function createRegistryGateway(options: { readonly definition: () => Definition; readonly behindProxy?: boolean; readonly log?: (line: string) => void; readonly fetch?: (input: string, init: RequestInit) => Promise<Response> }): RegistryGateway {
  const log = options.log ?? ((): void => undefined);
  const secrets = new Map<string, string>();
  const settings = new Map<string, string>();
  const rate = new RateWindow(CALLS_A_MINUTE, 60_000);

  const say = (response: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', ...extra });
    response.end(JSON.stringify(body));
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

  const tokens = async (request: IncomingMessage, response: ServerResponse, writer: boolean): Promise<void> => {
    if (!writer) {
      request.resume();
      return say(response, 401, { error: 'Setting the gateway\'s tokens needs the write key, or a writer\'s sign-in.' }, { 'www-authenticate': 'Bearer' });
    }
    const named = siteTokenNames(options.definition());
    if (request.method === 'GET') return say(response, 200, { secrets: [...secrets.keys()].filter(name => named.secrets.has(name)).sort(), settings: [...settings.keys()].filter(name => named.settings.has(name)).sort() });
    if (request.method === 'DELETE') {
      request.resume();
      secrets.clear();
      settings.clear();
      log('gateway: every token was taken away');
      return say(response, 200, { secrets: [], settings: [] });
    }
    if (request.method !== 'PUT') {
      request.resume();
      return say(response, 405, { error: 'GET, PUT or DELETE.' }, { allow: 'GET, PUT, DELETE' });
    }
    const text = await readLimited(asRequest(request, '/gateway/tokens'), MOST_TOKENS_BODY);
    if (text === 'too-large') return say(response, 413, { error: 'The body is too large.' }, { connection: 'close' });
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return say(response, 400, { error: 'Send JSON such as { "secrets": { "cms.token": "..." }, "settings": { "cms.url": "https://..." } }.' });
    }
    const given = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const take = (kind: 'secrets' | 'settings', allowed: Set<string>, into: Map<string, string>): string | undefined => {
      const values = given[kind];
      if (values === undefined) return undefined;
      if (typeof values !== 'object' || values === null || Array.isArray(values)) return `"${kind}" must be an object of names.`;
      for (const [name, value] of Object.entries(values)) {
        // Only a name a site-token API of this definition uses. A value is never said back, even in a refusal.
        if (!allowed.has(name)) return `"${name}" is not a ${kind === 'secrets' ? 'secret' : 'setting'} a site-token API of this definition names.`;
        if (value !== null && (typeof value !== 'string' || value === '' || value.length > MOST_VALUE)) return `The value of "${name}" must be text of at most ${MOST_VALUE} characters, or null to take it away.`;
        if (kind === 'settings' && typeof value === 'string' && !/^https:\/\//.test(value) && [...Object.values(options.definition().contract.apis ?? {})].some(api => api.base.$setting === name)) return `"${name}" is an API's address, and must start with https://.`;
      }
      for (const [name, value] of Object.entries(values)) {
        if (value === null) into.delete(name);
        else into.set(name, value as string);
      }
      return undefined;
    };
    const wrong = take('secrets', named.secrets, secrets) ?? take('settings', named.settings, settings);
    if (wrong !== undefined) return say(response, 400, { error: wrong });
    log(`gateway: tokens set (${secrets.size} secret(s), ${settings.size} setting(s))`);
    return say(response, 200, { secrets: [...secrets.keys()].sort(), settings: [...settings.keys()].sort() });
  };

  return {
    async handle(request, response, rest, writer) {
      if (rest.length === 1 && rest[0] === 'tokens') return tokens(request, response, writer);
      if (!(rest.length === 2 && rest[0] === 'call') && !(request.method === 'OPTIONS' && rest[0] === 'call')) {
        request.resume();
        return say(response, 404, { error: 'Nothing is served at this address.' });
      }
      const definition = options.definition();
      const gateway = createGateway({
        contract: gatewayContractOf(definition),
        settings: Object.fromEntries(settings),
        secrets: Object.fromEntries(secrets),
        only: { sources: ['site-token'], methods: ['GET'], https: true },
        over: () => rate.over(addressGroup(clientAddress(request, options.behindProxy === true))),
        log,
        ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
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
