/**
 * Signing in to write, for a hosted registry.
 *
 * It follows the MCP authorization spec (OAuth 2.1). The registry is both the protected resource and a small
 * authorization server. It does not keep passwords: it hands the question of who someone is to GitHub.
 *
 *   1. A tool (Claude Code, say) registers itself at /register and gets a client id.
 *   2. The tool sends the person's browser to /authorize, with a PKCE challenge.
 *   3. The registry shows a consent page: which tool, and where the sign-in will be sent. The person approves or cancels.
 *      Without this page, anyone could register a tool of their own and send a listed writer a link that hands the
 *      attacker a code, because GitHub does not ask again for an app the person already approved.
 *   4. On approval the browser goes to GitHub, and the person signs in there.
 *   5. GitHub sends the browser back to /oauth/github/callback. The registry swaps the GitHub code for the person's login
 *      and id, checks them against the list of writers, and sends the browser back to the tool with its own code.
 *   6. The tool swaps that code, with the PKCE verifier, for an access token (1 hour) and a refresh token (30 days).
 *
 * Tokens are random strings. Only their SHA-256 is kept, in memory and in the store. The list of writers is checked on
 * every request, so taking a login off the list stops its tokens at once. A login is tied to the GitHub id it was first
 * seen with, because a login can be renamed and then claimed by someone else.
 *
 * Uses only Node APIs, so it runs the same under bun and Node 20.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readLimited } from './body.ts';
import { RateWindow, clientAddress } from './rate.ts';
import { MemoryAuthStore } from './store.ts';
import type { AuthStore, ClientRecord, TokenRecord } from './store.ts';

export interface AuthOptions {
  /** The public address of this service, with no slash at the end, such as https://registry.example.com. */
  readonly baseUrl: string;
  /** The GitHub OAuth app's client id and secret. */
  readonly clientId: string;
  readonly clientSecret: string;
  /**
   * The GitHub logins that may write, asked on every request. Compared without regard to letter case.
   * An entry may be `login:id` (such as `alice:12345`) to also require that GitHub account number.
   */
  readonly writers: () => readonly string[];
  /** Where to keep tokens and registered tools. Left out, they are kept in memory only. */
  readonly store?: AuthStore;
  /** The fetch used to talk to GitHub. Tests hand in a fake. */
  readonly fetch?: typeof fetch;
  readonly log?: (line: string) => void;
  /** Where GitHub's pages are. Only a test changes these. */
  readonly github?: { readonly authorize: string; readonly token: string; readonly user: string };
  /** For tests: the clock. */
  readonly now?: () => number;
  /** Trust the last X-Forwarded-For entry as the caller's address. Only behind a proxy that sets it (INREGISTER_BEHIND_PROXY). */
  readonly behindProxy?: boolean;
}

export interface Auth {
  /** Answers a request that belongs to sign-in. Returns false when the request is none of its business. */
  handle(request: IncomingMessage, response: ServerResponse, url: URL): Promise<boolean>;
  /** The login a valid access token belongs to, when that login is still on the list of writers. */
  whoIs(token: string): string | undefined;
  /** The same, with the GitHub account id the token was issued for. */
  whoIsWithId(token: string): { readonly login: string; readonly id: number } | undefined;
  /** Where a tool learns how to sign in. Sent in the `WWW-Authenticate` header. */
  readonly resourceMetadataUrl: string;
}

const GITHUB = { authorize: 'https://github.com/login/oauth/authorize', token: 'https://github.com/login/oauth/access_token', user: 'https://api.github.com/user' };
const ACCESS_LIFE = 60 * 60_000;
const REFRESH_LIFE = 30 * 24 * 60 * 60_000;
const CODE_LIFE = 2 * 60_000;
const PENDING_LIFE = 10 * 60_000;
/** A tool that registered and never signed anyone in is forgotten after this. */
const UNUSED_CLIENT_LIFE = 24 * 60 * 60_000;
const MAX_PENDING = 2000;
const MAX_CODES = 2000;
const MAX_CLIENTS = 1000;
/** How many sign-ins one tool may have waiting at once. */
const PER_CLIENT = 20;
const MAX_BODY = 16 * 1024;
const RATE = 40;
const RATE_WINDOW = 60_000;
const SCOPE = 'write';
/** A project's MCP door, `/p/<name>/mcp`, with a name a project could have. Its owners sign in here as on the shared registry (record 0058). */
const PROJECT_RESOURCE = /^\/p\/([a-z][a-z0-9-]{1,38}[a-z0-9])\/mcp$/;
const COOKIE = 'ir_consent';
/** A custom scheme a browser would run or show as a page is never a place to send a code. */
const BAD_SCHEMES = new Set(['javascript:', 'data:', 'file:', 'vbscript:', 'about:', 'blob:', 'http:', 'https:']);

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');
const random = (): string => randomBytes(32).toString('base64url');
const escapeHtml = (text: string): string => text.replace(/[&<>"'`]/g, char => `&#${char.charCodeAt(0)};`);

/** True when two texts are the same, taking the same time whether or not they are. */
function same(given: string, wanted: string): boolean {
  const one = Buffer.from(given);
  const two = Buffer.from(wanted);
  return one.length === two.length && timingSafeEqual(one, two);
}

const loopbackHost = (host: string): boolean => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
const loopbackUri = (text: string): boolean => {
  try {
    const url = new URL(text);
    return url.protocol === 'http:' && loopbackHost(url.hostname);
  } catch {
    return false;
  }
};

/** Is this a redirect address a tool may register? https, http on this machine, or a tool's own scheme. No fragment. */
function goodRedirect(text: unknown): text is string {
  if (typeof text !== 'string' || text.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return false;
  }
  if (url.hash !== '' || text.includes('#') || url.username !== '' || url.password !== '') return false;
  if (url.protocol === 'https:') return true;
  if (url.protocol === 'http:') return loopbackHost(url.hostname);
  return !BAD_SCHEMES.has(url.protocol);
}

/** A sign-in the person has been asked about, and has not yet answered. */
interface Consent {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly state: string | undefined;
  /** The SHA-256 of the token the page carries and the cookie repeats. */
  readonly csrfHash: string;
  readonly expires: number;
}

/** A sign-in that was approved and sent to GitHub. */
interface Pending {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly state: string | undefined;
  readonly expires: number;
}

interface Code {
  readonly login: string;
  readonly githubId: number;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly expires: number;
}

interface Who {
  readonly login: string;
  readonly id: number;
}

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Sets sign-in up. Reads what the store kept, so tokens handed out before a restart still work. */
export async function createAuth(options: AuthOptions): Promise<Auth> {
  const log = options.log ?? ((): void => undefined);
  const store = options.store ?? new MemoryAuthStore();
  const doFetch = options.fetch ?? fetch;
  const github = options.github ?? GITHUB;
  const now = options.now ?? Date.now;
  const base = options.baseUrl.replace(/\/+$/, '');
  const resourceMetadataUrl = `${base}/.well-known/oauth-protected-resource/mcp`;
  const callback = `${base}/oauth/github/callback`;

  const tokens = new Map<string, TokenRecord>();
  const clients = new Map<string, ClientRecord>();
  const bindings = new Map<string, number>();
  const consents = new Map<string, Consent>();
  const pending = new Map<string, Pending>();
  const codes = new Map<string, Code>();
  const tries = new RateWindow(RATE, RATE_WINDOW);

  try {
    const kept = await store.load();
    for (const token of kept.tokens) if (token.expiresAt > now()) tokens.set(token.hash, token);
    for (const client of kept.clients) if (client.expiresAt === undefined || client.expiresAt > now()) clients.set(client.clientId, client);
    for (const binding of kept.bindings) bindings.set(binding.login, binding.githubId);
    log(`auth: ${tokens.size} saved token(s) and ${clients.size} registered tool(s) were loaded`);
  } catch (problem) {
    log(`auth: saved sign-ins could not be loaded: ${problem instanceof Error ? problem.message : String(problem)}`);
  }

  /** Is this GitHub account on the list? An entry `login:id` also needs the id. */
  const mayWrite = (login: string, id: number): boolean =>
    options.writers().some(entry => {
      const [name, wanted] = entry.trim().toLowerCase().split(':');
      return name === login.toLowerCase() && (wanted === undefined || wanted === String(id));
    });

  const keep = async (work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch (problem) {
      // The change still holds until this machine restarts. Say so, without saying anything about a token.
      log(`auth: a sign-in change was NOT saved: ${problem instanceof Error ? problem.message : String(problem)}`);
    }
  };

  const forget = (hashes: readonly string[]): void => {
    for (const hash of hashes) tokens.delete(hash);
    void keep(() => store.dropTokens(hashes));
  };

  const prune = (): void => {
    const at = now();
    for (const [key, item] of consents) if (item.expires <= at) consents.delete(key);
    for (const [key, item] of pending) if (item.expires <= at) pending.delete(key);
    for (const [key, item] of codes) if (item.expires <= at) codes.delete(key);
    for (const [hash, token] of tokens) if (token.expiresAt <= at) tokens.delete(hash);
    const gone = [...clients.values()].filter(client => client.expiresAt !== undefined && client.expiresAt <= at).map(client => client.clientId);
    if (gone.length > 0) {
      for (const id of gone) clients.delete(id);
      void keep(() => store.dropClients(gone));
    }
  };

  /** How many sign-ins this tool has waiting, asked about or sent to GitHub. */
  const waiting = (clientId: string): number => [...consents.values(), ...pending.values()].filter(item => item.clientId === clientId).length;

  const open = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '600' };

  const json = (response: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', pragma: 'no-cache', 'x-content-type-options': 'nosniff', ...open, ...extra });
    response.end(JSON.stringify(body));
  };
  const oauthError = (response: ServerResponse, status: number, error: string, description: string): void => json(response, status, { error, error_description: description });
  const words = (response: ServerResponse, status: number, said: string, extra: Record<string, string> = {}): void => {
    response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra });
    response.end(said);
  };
  const redirect = (response: ServerResponse, target: string, params: Record<string, string | undefined>, extra: Record<string, string> = {}): void => {
    const to = new URL(target);
    for (const [key, value] of Object.entries(params)) if (value !== undefined) to.searchParams.set(key, value);
    response.writeHead(302, { location: to.toString(), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra });
    response.end();
  };
  /** The cookie that ties the consent page to the browser that was shown it. Cleared when empty. */
  const consentCookie = (value: string): string => `${COOKIE}=${value}; Path=/authorize; HttpOnly; SameSite=Strict; Max-Age=${value === '' ? 0 : PENDING_LIFE / 1000}${base.startsWith('https:') ? '; Secure' : ''}`;

  const readForm = async (request: IncomingMessage): Promise<string> => {
    const body = await readLimited(request, MAX_BODY);
    if (body === 'too-large') throw new Error('too large');
    return body.toString('utf8');
  };

  const issue = async (who: Who, clientId: string, family: string): Promise<Record<string, unknown>> => {
    prune();
    const access = random();
    const refresh = random();
    const at = now();
    const records: TokenRecord[] = [
      { hash: sha256(access), kind: 'access', login: who.login, githubId: who.id, clientId, family, expiresAt: at + ACCESS_LIFE },
      { hash: sha256(refresh), kind: 'refresh', login: who.login, githubId: who.id, clientId, family, expiresAt: at + REFRESH_LIFE },
    ];
    for (const record of records) tokens.set(record.hash, record);
    await keep(() => store.saveTokens(records));
    // A tool that has signed someone in is kept: it no longer expires.
    const client = clients.get(clientId);
    if (client?.expiresAt !== undefined) {
      const { expiresAt: _expiresAt, ...kept } = client;
      clients.set(clientId, kept);
      await keep(() => store.saveClient(kept));
    }
    return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_LIFE / 1000, refresh_token: refresh, scope: SCOPE };
  };

  const metadata = (response: ServerResponse, path: string): boolean => {
    if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp') {
      json(response, 200, { resource: `${base}/mcp`, authorization_servers: [base], bearer_methods_supported: ['header'], scopes_supported: [SCOPE], resource_name: 'InRegisterAi registry' });
      return true;
    }
    // A project's MCP door (record 0058). Answered for any name a project could have, so it says nothing about which exist.
    const project = PROJECT_RESOURCE.exec(path.slice('/.well-known/oauth-protected-resource'.length))?.[1];
    if (path.startsWith('/.well-known/oauth-protected-resource/p/') && project !== undefined) {
      json(response, 200, { resource: `${base}/p/${project}/mcp`, authorization_servers: [base], bearer_methods_supported: ['header'], scopes_supported: [SCOPE], resource_name: `InRegisterAi project ${project}` });
      return true;
    }
    if (path === '/.well-known/oauth-authorization-server') {
      json(response, 200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        registration_endpoint: `${base}/register`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        scopes_supported: [SCOPE],
      });
      return true;
    }
    return false;
  };

  /** Dynamic client registration (RFC 7591). Public clients only: a tool has no secret to keep. */
  const register = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let body: unknown;
    try {
      body = JSON.parse(await readForm(request));
    } catch {
      return oauthError(response, 400, 'invalid_client_metadata', 'The body must be small JSON.');
    }
    const uris = plain(body) ? body['redirect_uris'] : undefined;
    if (!Array.isArray(uris) || uris.length < 1 || uris.length > 5 || !uris.every(goodRedirect)) {
      return oauthError(response, 400, 'invalid_redirect_uri', "Give 1 to 5 redirect_uris: https, http on this machine, or the tool's own scheme, with no fragment.");
    }
    prune();
    if (clients.size >= MAX_CLIENTS) return oauthError(response, 503, 'temporarily_unavailable', 'This registry cannot take more tools right now.');
    const rawName = plain(body) ? body['client_name'] : undefined;
    const name = typeof rawName === 'string' ? rawName.replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 80) : '';
    const at = now();
    const client: ClientRecord = { clientId: random(), redirectUris: [...new Set(uris as string[])], name, at, expiresAt: at + UNUSED_CLIENT_LIFE };
    clients.set(client.clientId, client);
    await keep(() => store.saveClient(client));
    json(response, 201, {
      client_id: client.clientId,
      client_id_issued_at: Math.floor(client.at / 1000),
      redirect_uris: client.redirectUris,
      client_name: name,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: SCOPE,
    });
  };

  /** The consent page. Plain HTML, no outside files, and it cannot be shown inside another page. */
  const consentPage = (client: ClientRecord, redirectUri: string, key: string, csrf: string): string => {
    const near = loopbackUri(redirectUri);
    const name = client.name === '' ? 'An unnamed tool' : client.name;
    const warning = near
      ? 'This address is on your own computer. Only continue if you just asked your AI tool to sign in.'
      : 'WARNING: this address is NOT on your own computer. If it is not a service you recognise, or you did not just ask your AI tool to sign in, choose Cancel.';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sign in to the registry</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem}code{word-break:break-all;background:#eee;padding:.1rem .3rem}.warn{border:2px solid #b00020;padding:.75rem;font-weight:600}button{font:inherit;padding:.5rem 1rem;margin-right:.5rem}</style>
</head>
<body>
<main>
<h1>Sign in to the registry</h1>
<p>The tool <strong>${escapeHtml(name)}</strong> wants you to sign in with GitHub so it can change this registry as you.</p>
<p>After you sign in, it will be sent to: <code>${escapeHtml(redirectUri)}</code></p>
<p${near ? '' : ' class="warn"'}>${escapeHtml(warning)}</p>
<form method="post" action="/authorize/decision">
<input type="hidden" name="request" value="${escapeHtml(key)}">
<input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
<button type="submit" name="decision" value="approve">Approve and continue to GitHub</button>
<button type="submit" name="decision" value="cancel">Cancel</button>
</form>
</main>
</body>
</html>
`;
  };

  /** The first leg: check the tool and its redirect address, remember the request, and ask the person. */
  const authorize = (response: ServerResponse, url: URL): void => {
    const query = url.searchParams;
    const client = clients.get(query.get('client_id') ?? '');
    const redirectUri = query.get('redirect_uri') ?? '';
    // Until the tool and its redirect address are known to match, nothing is sent back to that address.
    if (client === undefined || !client.redirectUris.includes(redirectUri)) return words(response, 400, 'This sign-in link is not valid: the tool is not registered here, or its redirect address does not match.');
    const state = query.get('state') ?? undefined;
    const fail = (error: string, description: string): void => redirect(response, redirectUri, { error, error_description: description, state });
    if (state !== undefined && state.length > 1024) return fail('invalid_request', 'The state is too long.');
    if (query.get('response_type') !== 'code') return fail('unsupported_response_type', 'Only response_type=code is answered.');
    const challenge = query.get('code_challenge') ?? '';
    if (query.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return fail('invalid_request', 'PKCE is required: send code_challenge and code_challenge_method=S256.');
    const resource = query.get('resource');
    const projectResource = resource !== null && resource.startsWith(`${base}/p/`) && PROJECT_RESOURCE.test(resource.slice(base.length));
    if (resource !== null && resource !== base && resource !== `${base}/mcp` && !projectResource) return fail('invalid_target', 'That is not this registry.');
    if (consents.size + pending.size >= MAX_PENDING || waiting(client.clientId) >= PER_CLIENT) return fail('temporarily_unavailable', 'Too many sign-ins are waiting. Try again in a minute.');
    const key = random();
    const csrf = random();
    consents.set(sha256(key), { clientId: client.clientId, redirectUri, challenge, state, csrfHash: sha256(csrf), expires: now() + PENDING_LIFE });
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      'referrer-policy': 'no-referrer',
      'set-cookie': consentCookie(csrf),
    });
    response.end(consentPage(client, redirectUri, key, csrf));
  };

  /** The person's answer. A POST that carries the token the page was given, and the cookie set with it. */
  const decide = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let form: URLSearchParams;
    try {
      form = new URLSearchParams(await readForm(request));
    } catch {
      return words(response, 400, 'The answer could not be read.');
    }
    const key = sha256(form.get('request') ?? '');
    const consent = consents.get(key);
    // Used once, whatever happens next.
    consents.delete(key);
    const clear = { 'set-cookie': consentCookie('') };
    if (consent === undefined || consent.expires <= now()) return words(response, 400, 'This sign-in page has expired or was already used. Start again from your tool.', clear);
    const csrf = form.get('csrf') ?? '';
    const cookie = /(?:^|;\s*)ir_consent=([^;]*)/.exec(request.headers.cookie ?? '')?.[1] ?? '';
    if (csrf === '' || !same(csrf, cookie) || !same(sha256(csrf), consent.csrfHash)) return words(response, 400, 'This answer did not come from the page that was shown to this browser. Start again from your tool.', clear);
    if (form.get('decision') !== 'approve') return redirect(response, consent.redirectUri, { error: 'access_denied', error_description: 'The sign-in was cancelled.', state: consent.state }, clear);
    const state = random();
    pending.set(sha256(state), { clientId: consent.clientId, redirectUri: consent.redirectUri, challenge: consent.challenge, state: consent.state, expires: now() + PENDING_LIFE });
    const to = new URL(github.authorize);
    to.searchParams.set('client_id', options.clientId);
    to.searchParams.set('redirect_uri', callback);
    to.searchParams.set('state', state);
    to.searchParams.set('allow_signup', 'false');
    response.writeHead(302, { location: to.toString(), 'cache-control': 'no-store', ...clear });
    response.end();
  };

  /** Swaps a GitHub code for the person's login and account number. Never keeps or logs GitHub's token. */
  const githubWho = async (code: string): Promise<Who | undefined> => {
    const swapped = await doFetch(github.token, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'inregisterai' },
      body: JSON.stringify({ client_id: options.clientId, client_secret: options.clientSecret, code, redirect_uri: callback }),
      signal: AbortSignal.timeout(10_000),
    });
    const given = (await swapped.json()) as unknown;
    const token = plain(given) ? given['access_token'] : undefined;
    if (!swapped.ok || typeof token !== 'string' || token === '') return undefined;
    const reply = await doFetch(github.user, { headers: { accept: 'application/json', authorization: `Bearer ${token}`, 'user-agent': 'inregisterai' }, signal: AbortSignal.timeout(10_000) });
    const user = (await reply.json()) as unknown;
    const login = plain(user) ? user['login'] : undefined;
    const id = plain(user) ? user['id'] : undefined;
    return reply.ok && typeof login === 'string' && /^[A-Za-z0-9-]{1,39}$/.test(login) && typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? { login, id } : undefined;
  };

  /** The second leg: GitHub has sent the person back. */
  const returned = async (response: ServerResponse, url: URL): Promise<void> => {
    const key = sha256(url.searchParams.get('state') ?? '');
    const request = pending.get(key);
    // Used once, whatever happens next.
    pending.delete(key);
    if (request === undefined) return words(response, 400, 'This sign-in link has expired or was already used. Start again from your tool.');
    const fail = (error: string, description: string): void => redirect(response, request.redirectUri, { error, error_description: description, state: request.state });
    const code = url.searchParams.get('code') ?? '';
    if (url.searchParams.has('error') || code === '' || code.length > 512) return fail('access_denied', 'GitHub did not sign you in.');
    let who: Who | undefined;
    try {
      who = await githubWho(code);
    } catch (problem) {
      log(`auth: GitHub could not be reached: ${problem instanceof Error ? problem.name : 'error'}`);
      return fail('server_error', 'GitHub could not be reached.');
    }
    if (who === undefined) {
      log('auth: GitHub did not accept a sign-in');
      return fail('access_denied', 'GitHub did not sign you in.');
    }
    if (!mayWrite(who.login, who.id)) {
      log(`auth: ${who.login} (account ${who.id}) signed in with GitHub but is not on the list of writers`);
      return fail('access_denied', 'That GitHub account is not on the list of people who may write here.');
    }
    // A login is tied to the account it was first seen with. If it now belongs to another account, it was renamed and reclaimed.
    const person = who;
    const name = person.login.toLowerCase();
    const bound = bindings.get(name);
    if (bound !== undefined && bound !== who.id) {
      log(`auth: ${who.login} signed in with account ${who.id}, but that login was first seen with account ${bound}. Refused.`);
      return fail('access_denied', 'That GitHub login is not the same account it was before.');
    }
    if (bound === undefined) {
      bindings.set(name, who.id);
      await keep(() => store.saveBinding({ login: name, githubId: person.id }));
    }
    const ours = random();
    codes.set(sha256(ours), { login: who.login, githubId: who.id, clientId: request.clientId, redirectUri: request.redirectUri, challenge: request.challenge, expires: now() + CODE_LIFE });
    if (codes.size > MAX_CODES) prune();
    log(`auth: ${who.login} signed in`);
    redirect(response, request.redirectUri, { code: ours, state: request.state });
  };

  const exchange = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let form: URLSearchParams;
    try {
      form = new URLSearchParams(await readForm(request));
    } catch {
      return oauthError(response, 400, 'invalid_request', 'The body must be a small form.');
    }
    const clientId = form.get('client_id') ?? '';
    const grant = form.get('grant_type');
    if (grant === 'authorization_code') {
      const hash = sha256(form.get('code') ?? '');
      const given = codes.get(hash);
      // Single use: gone the moment it is looked at, even if what follows is refused.
      codes.delete(hash);
      const verifier = form.get('code_verifier') ?? '';
      if (given === undefined || given.expires <= now()) return oauthError(response, 400, 'invalid_grant', 'The code is wrong, used or expired.');
      if (!same(clientId, given.clientId) || !same(form.get('redirect_uri') ?? '', given.redirectUri)) return oauthError(response, 400, 'invalid_grant', 'The code was not issued to this tool and redirect address.');
      if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || !same(createHash('sha256').update(verifier).digest('base64url'), given.challenge)) return oauthError(response, 400, 'invalid_grant', 'The PKCE verifier does not match.');
      // Asked again here, so a login taken off the list between the two legs gets nothing.
      if (!mayWrite(given.login, given.githubId)) return oauthError(response, 400, 'invalid_grant', 'That GitHub account is not on the list of people who may write here.');
      return json(response, 200, await issue({ login: given.login, id: given.githubId }, given.clientId, random()));
    }
    if (grant === 'refresh_token') {
      const hash = sha256(form.get('refresh_token') ?? '');
      const record = tokens.get(hash);
      if (record?.kind === 'spent') {
        // A refresh token that was already swapped is being shown again: a copy was taken. The whole sign-in is ended.
        const family = [...tokens.values()].filter(token => token.family === record.family).map(token => token.hash);
        forget(family);
        log(`auth: a refresh token that was already used was shown again for ${record.login}. That sign-in was revoked, ${family.length} token(s).`);
        return oauthError(response, 400, 'invalid_grant', 'The refresh token is wrong, used or expired.');
      }
      if (record === undefined || record.kind !== 'refresh' || record.expiresAt <= now() || !same(clientId, record.clientId)) return oauthError(response, 400, 'invalid_grant', 'The refresh token is wrong, used or expired.');
      // Each refresh token works once. It is kept, marked spent, so that showing it again is noticed.
      const spent: TokenRecord = { ...record, kind: 'spent' };
      tokens.set(hash, spent);
      await keep(() => store.saveTokens([spent]));
      if (!mayWrite(record.login, record.githubId)) return oauthError(response, 400, 'invalid_grant', 'That GitHub account is not on the list of people who may write here.');
      return json(response, 200, await issue({ login: record.login, id: record.githubId }, record.clientId, record.family));
    }
    oauthError(response, 400, 'unsupported_grant_type', 'Use authorization_code or refresh_token.');
  };

  const routes: Record<string, 'GET' | 'POST'> = { '/register': 'POST', '/token': 'POST', '/authorize': 'GET', '/authorize/decision': 'POST', '/oauth/github/callback': 'GET' };

  const whoIsWithId = (token: string): { readonly login: string; readonly id: number } | undefined => {
    const record = tokens.get(sha256(token));
    if (record === undefined || record.kind !== 'access' || record.expiresAt <= now()) return undefined;
    if (!mayWrite(record.login, record.githubId)) return undefined;
    return (bindings.get(record.login.toLowerCase()) ?? record.githubId) === record.githubId ? { login: record.login, id: record.githubId } : undefined;
  };

  return {
    resourceMetadataUrl,
    whoIs: token => whoIsWithId(token)?.login,
    whoIsWithId,
    async handle(request, response, url) {
      const path = url.pathname;
      const method = request.method ?? 'GET';
      const wants = routes[path];
      if (wants === undefined && !path.startsWith('/.well-known/oauth-')) return false;
      const browserOnly = path === '/authorize' || path === '/authorize/decision' || path === '/oauth/github/callback';
      if (method === 'OPTIONS' && !browserOnly) {
        response.writeHead(204, open);
        response.end();
        return true;
      }
      if (wants === undefined) {
        if (method !== 'GET' && method !== 'HEAD') json(response, 405, { error: 'invalid_request' }, { allow: 'GET' });
        else if (!metadata(response, path)) json(response, 404, { error: 'not_found' });
        return true;
      }
      if (tries.over(clientAddress(request, options.behindProxy === true), now())) {
        json(response, 429, { error: 'slow_down', error_description: 'Too many sign-in requests. Wait a minute.' }, { 'retry-after': '60' });
        return true;
      }
      if (method !== wants) {
        json(response, 405, { error: 'invalid_request', error_description: `Use ${wants}.` }, { allow: wants });
        return true;
      }
      prune();
      if (path === '/register') await register(request, response);
      else if (path === '/token') await exchange(request, response);
      else if (path === '/authorize/decision') await decide(request, response);
      else {
        request.resume();
        if (path === '/authorize') authorize(response, url);
        else await returned(response, url);
      }
      return true;
    },
  };
}
