import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Api, Call } from '@inregister/definition';
import { createSignIn } from '../../../recipes/sign-in-oidc/server/oidc.ts';
import type { SignIn, SignInOptions } from '../../../recipes/sign-in-oidc/server/oidc.ts';
import { developmentStore } from '../../../recipes/sign-in-oidc/server/store.ts';
import type { SignInStore } from '../../../recipes/sign-in-oidc/server/store.ts';
import { createGateway, sessionCookie } from '../src/index.ts';
import type { Gateway } from '../src/index.ts';

/**
 * The recipe `sign-in-oidc`, wired to the real gateway, against a small OpenID provider written here. The provider is a
 * function that answers `fetch`: nothing leaves this process. Every name and value is made up for the test.
 */
const RECIPE = join(import.meta.dir, '..', '..', '..', 'recipes', 'sign-in-oidc');
const SITE = 'https://site.example';
const ISSUER = 'https://id.example';
const CLIENT = 'example-client';
const CLIENT_SECRET = 'example-secret';

const base64url = (data: Uint8Array | string): string => Buffer.from(data).toString('base64url');
const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const otherKeys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'one', alg: 'RS256', use: 'sig' };

/** A small OpenID provider: discovery, keys, codes with PKCE, rotating refresh tokens with reuse detection, and revocation. */
function localProvider() {
  let made = 0;
  const codes = new Map<string, URLSearchParams>();
  /** Every refresh token given, and whether it is still good. */
  const refreshTokens = new Map<string, boolean>();
  const provider = {
    /** Every token and code given, to look for in what the browser receives. */
    secrets: [] as string[],
    goodAccess: new Set<string>(),
    asked: [] as string[],
    subject: 'person-1',
    nonce: undefined as string | undefined,
    signWith: keys.privateKey,
    metadata: {} as Record<string, unknown>,
    /** Answers the next token requests in place of the provider. */
    fault: undefined as (() => Response) | undefined,
    /** Answers revocations in place of the provider. */
    revokeFault: undefined as (() => Response | Promise<Response>) | undefined,
    beforeRefresh: async (): Promise<void> => undefined,
    refreshSubject: undefined as string | undefined,
    refreshTokens,
    /** The person signs in: gives the address the provider sends the browser back to. */
    approve(address: string): string {
      const asked = new URL(address).searchParams;
      const code = `code-${++made}`;
      codes.set(code, asked);
      provider.secrets.push(code);
      const back = new URL(asked.get('redirect_uri') ?? '');
      back.searchParams.set('code', code);
      back.searchParams.set('state', asked.get('state') ?? '');
      return back.href;
    },
    expire(): void {
      provider.goodAccess.clear();
    },
    async tokens(nonce: string | null, subject: string): Promise<Response> {
      const now = Math.floor(Date.now() / 1000);
      const claims = { iss: ISSUER, aud: CLIENT, sub: subject, iat: now, exp: now + 300, ...(nonce === null ? {} : { nonce }) };
      const text = `${base64url(JSON.stringify({ alg: 'RS256', kid: 'one' }))}.${base64url(JSON.stringify(claims))}`;
      const signed = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', provider.signWith, new TextEncoder().encode(text)));
      const answer = { access_token: `access-${++made}`, refresh_token: `refresh-${++made}`, id_token: `${text}.${base64url(signed)}`, token_type: 'bearer', expires_in: 300 };
      provider.secrets.push(answer.access_token, answer.refresh_token, answer.id_token);
      provider.goodAccess.add(answer.access_token);
      refreshTokens.set(answer.refresh_token, true);
      return Response.json(answer);
    },
    fetch: async (address: string, init: { method: string; body?: unknown }): Promise<Response> => {
      const { pathname, origin } = new URL(address);
      if (origin !== ISSUER) throw new Error(`The test asked for ${address}.`);
      if (pathname === '/.well-known/openid-configuration') {
        return Response.json({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, jwks_uri: `${ISSUER}/keys`, end_session_endpoint: `${ISSUER}/logout`, revocation_endpoint: `${ISSUER}/revoke`, response_types_supported: ['code'], id_token_signing_alg_values_supported: ['RS256'], ...provider.metadata });
      }
      if (pathname === '/keys') return Response.json({ keys: [jwk] });
      const body = new URLSearchParams(String(init.body));
      if (body.get('client_id') !== CLIENT || body.get('client_secret') !== CLIENT_SECRET) return Response.json({ error: 'invalid_client' }, { status: 401 });
      if (pathname === '/revoke') {
        provider.asked.push(`revoke ${body.get('token') ?? ''}`);
        if (provider.revokeFault !== undefined) return provider.revokeFault();
        refreshTokens.set(body.get('token') ?? '', false);
        return new Response(null, { status: 200 });
      }
      if (pathname !== '/token') return new Response(null, { status: 404 });
      const grant = body.get('grant_type') ?? '';
      provider.asked.push(grant);
      if (grant === 'refresh_token') await provider.beforeRefresh();
      if (provider.fault !== undefined) return provider.fault();
      if (grant === 'authorization_code') {
        const code = body.get('code') ?? '';
        const asked = codes.get(code);
        codes.delete(code);
        const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.get('code_verifier') ?? ''))));
        if (asked === undefined || asked.get('code_challenge') !== challenge || asked.get('redirect_uri') !== body.get('redirect_uri')) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return provider.tokens(provider.nonce ?? asked.get('nonce'), provider.subject);
      }
      const token = body.get('refresh_token') ?? '';
      if (refreshTokens.get(token) !== true) {
        // A refresh token used twice: every one is ended, as providers that rotate do.
        for (const one of refreshTokens.keys()) refreshTokens.set(one, false);
        return Response.json({ error: 'invalid_grant' }, { status: 400 });
      }
      refreshTokens.set(token, false);
      return provider.tokens(null, provider.refreshSubject ?? provider.subject);
    },
  };
  return provider;
}
type Provider = ReturnType<typeof localProvider>;

const orders: Api = { purpose: 'Orders.', base: { $setting: 'orders.url' }, session: { source: 'provider', provider: 'company-id' } };
const list: Call = { purpose: 'My orders.', backend: { method: 'GET', path: '/orders', api: 'orders' }, returns: { type: 'object', properties: { count: { type: 'number' } }, required: ['count'] } };

let provider: Provider;
let store: SignInStore;
let logged: string[];
/** Everything any browser was sent, as text. */
let seen: string[];

/** One copy of the site's server: the sign-in and the gateway, as the README mounts them. */
function server(extra: Partial<SignInOptions> = {}): { readonly signIn: SignIn; readonly gateway: Gateway; handle(request: Request): Promise<Response> } {
  const log = (line: string): void => void logged.push(line);
  const signIn = createSignIn({ site: SITE, issuer: ISSUER, clientId: CLIENT, clientSecret: CLIENT_SECRET, store, sessionCookie: session => sessionCookie(session, { adapter: 'company-id' }), allow: 'everyone', fetch: provider.fetch, log, ...extra });
  const gateway = createGateway({
    contract: { calls: { 'orders.list': list }, apis: { orders }, providers: ['company-id'], pages: { 'orders-page': { needs: 'signed-in', data: { orders: { call: 'orders.list' } } } } },
    settings: { 'orders.url': 'https://orders.example' },
    adapters: { 'company-id': signIn.adapter },
    clientOf: () => '192.0.2.1',
    log,
    fetch: async (_url, init) => {
      const token = new Headers(init.headers).get('authorization')?.replace('Bearer ', '') ?? '';
      return provider.goodAccess.has(token) ? Response.json({ count: 3 }) : new Response(null, { status: 401 });
    },
  });
  return { signIn, gateway, handle: request => (gateway.owns(request.url) ? gateway.handle(request) : signIn.handle(request)) };
}

/** A browser: keeps its cookies, follows nothing by itself, and writes down all it receives. */
function browser(site: { handle(request: Request): Promise<Response> }) {
  const jar = new Map<string, string>();
  const cookie = (): string => [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  const send = async (address: string, init: RequestInit = {}, on = site): Promise<Response> => {
    const response = await on.handle(new Request(new URL(address, SITE), { ...init, headers: { ...(init.headers as Record<string, string> | undefined), cookie: cookie() } }));
    for (const one of response.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(one) ?? [];
      if (/Max-Age=0/.test(one)) jar.delete(name);
      else jar.set(name, value);
    }
    seen.push(`${response.status} ${JSON.stringify([...response.headers])} ${await response.clone().text()}`);
    return response;
  };
  return {
    jar,
    go: (address: string): Promise<Response> => send(address),
    call: (on = site): Promise<Response> => send('/ir-gateway/call/orders.list', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, on),
    signOut: (): Promise<Response> => send('/ir-gateway/sign-out', { method: 'POST' }),
    session: async (): Promise<{ signedIn: boolean; subject?: string }> => (await send('/ir-gateway/session')).json() as Promise<{ signedIn: boolean; subject?: string }>,
    async start(to = '/orders'): Promise<string> {
      const response = await send(`/sign-in/start?to=${encodeURIComponent(to)}`);
      expect(response.status).toBe(303);
      return locationOf(response);
    },
    async signIn(to?: string): Promise<Response> {
      return send(provider.approve(await this.start(to)));
    },
  };
}
const locationOf = (response: Response): string => response.headers.get('location') ?? '';
const SESSION_COOKIE = '__Host-ir-session';

/** Nothing any browser was sent, and nothing in the log, holds a token, a code, the client's secret or a session (in the log). */
function expectNoSecrets(): void {
  expect(seen.length).toBeGreaterThan(0);
  expect(provider.secrets.length).toBeGreaterThan(0);
  for (const secret of [...provider.secrets, CLIENT_SECRET]) {
    // By whole word: `code-1` is not in `code-12`.
    const word = new RegExp(`${secret.replaceAll('.', '\\.')}(?![\\w-])`);
    for (const text of [...seen, ...logged]) expect(text).not.toMatch(word);
  }
}

beforeEach(() => {
  provider = localProvider();
  store = developmentStore();
  logged = [];
  seen = [];
});

describe('sign-in', () => {
  test('a full sign-in, then a call with the token the browser never sees', async () => {
    const one = browser(server());
    expect((await one.call()).status).toBe(401);
    const asked = new URL(await one.start('/orders?page=2'));
    expect(asked.origin + asked.pathname).toBe(`${ISSUER}/authorize`);
    expect(asked.searchParams.get('redirect_uri')).toBe(`${SITE}/sign-in/callback`);
    expect(asked.searchParams.get('code_challenge_method')).toBe('S256');
    expect(asked.searchParams.get('scope')).toBe('openid offline_access');
    const back = await one.go(provider.approve(asked.href));
    expect(locationOf(back)).toBe(`${SITE}/orders?page=2`);
    const cookie = back.headers.getSetCookie().find(text => text.startsWith(SESSION_COOKIE)) ?? '';
    expect(cookie).toContain('=company-id~');
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(cookie).toContain(part);
    const answer = await one.call();
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ count: 3 });
    expect((await one.session()).signedIn).toBe(true);
    expectNoSecrets();
  });

  test('a wrong or missing state is refused, and does not use up the real one', async () => {
    const one = browser(server());
    const back = new URL(provider.approve(await one.start()));
    const wrong = new URL(back);
    wrong.searchParams.set('state', 'x'.repeat(43));
    expect(locationOf(await one.go(wrong.href))).toBe(`${SITE}/?sign-in=expired`);
    wrong.searchParams.delete('state');
    expect(locationOf(await one.go(wrong.href))).toBe(`${SITE}/?sign-in=expired`);
    expect(provider.asked).toEqual([]);
    expect(one.jar.has(SESSION_COOKIE)).toBe(false);
    expect(locationOf(await one.go(back.href))).toBe(`${SITE}/orders`);
  });

  test('an ID token with a wrong nonce, or signed with another key, is refused', async () => {
    const one = browser(server());
    provider.nonce = 'another-nonce';
    expect(locationOf(await one.signIn())).toBe(`${SITE}/?sign-in=failed`);
    provider.nonce = undefined;
    provider.signWith = otherKeys.privateKey;
    expect(locationOf(await one.signIn())).toBe(`${SITE}/?sign-in=failed`);
    expect(one.jar.has(SESSION_COOKIE)).toBe(false);
    expectNoSecrets();
  });

  test("the provider's answer works once", async () => {
    const one = browser(server());
    const address = await one.start();
    const cookies = new Map(one.jar);
    const back = provider.approve(address);
    await one.go(back);
    // Shown again with the very cookies it first came with.
    const again = browser(server());
    for (const [name, value] of cookies) again.jar.set(name, value);
    expect(locationOf(await again.go(back))).toBe(`${SITE}/?sign-in=expired`);
    expect(again.jar.has(SESSION_COOKIE)).toBe(false);
    expect(provider.asked).toEqual(['authorization_code']);
  });

  test('a code the provider has already taken is refused', async () => {
    const one = browser(server());
    const first = new URL(provider.approve(await one.start()));
    await one.go(first.href);
    const second = new URL(provider.approve(await one.start()));
    second.searchParams.set('code', first.searchParams.get('code') ?? '');
    const before = one.jar.get(SESSION_COOKIE);
    expect(locationOf(await one.go(second.href))).toBe(`${SITE}/?sign-in=failed`);
    expect(one.jar.get(SESSION_COOKIE)).toBe(before);
  });

  test('an answer opened in another browser signs no one in', async () => {
    const site = server();
    const back = provider.approve(await browser(site).start());
    const other = browser(site);
    expect(locationOf(await other.go(back))).toBe(`${SITE}/?sign-in=expired`);
    // Also when that browser has a sign-in of its own on its way.
    await other.start();
    expect(locationOf(await other.go(back))).toBe(`${SITE}/?sign-in=expired`);
    expect(other.jar.has(SESSION_COOKIE)).toBe(false);
    expect(provider.asked).toEqual([]);
  });

  test('a second sign-in begun in another tab does not break the first', async () => {
    const one = browser(server());
    const [first, second] = [await one.start('/one'), await one.start('/two')];
    expect(locationOf(await one.go(provider.approve(first)))).toBe(`${SITE}/one`);
    expect(second).not.toBe(first);
  });

  test('the return path cannot leave the site', async () => {
    const one = browser(server());
    for (const to of ['https://other.example/', '//other.example', '/\\other.example', '\\\\other.example', '/\t/other.example', 'javascript:alert(1)', 'https://site.example@other.example/', 'https://site.example.other.example/', 'http://site.example/', '/sign-in/start', `/${'a'.repeat(3000)}`]) {
      expect([to, locationOf(await one.signIn(to))]).toEqual([to, `${SITE}/`]);
    }
    // A path that turns into two slashes stays on this site, because the whole address is sent.
    expect(new URL(locationOf(await one.signIn('/.//other.example'))).origin).toBe(SITE);
    expect(locationOf(await one.signIn('/orders?a=1#b'))).toBe(`${SITE}/orders?a=1#b`);
  });

  test('a forged host changes nothing the provider or the browser is told', async () => {
    const response = await server().signIn.handle(new Request('https://forged.example/sign-in/start?to=/orders'));
    expect(new URL(locationOf(response)).searchParams.get('redirect_uri')).toBe(`${SITE}/sign-in/callback`);
  });

  test('a person who cancels, one who is not allowed, and a provider that is down each say so', async () => {
    const one = browser(server({ allow: claims => claims.sub === 'person-2' }));
    const cancelled = new URL(`${SITE}/sign-in/callback?error=access_denied`);
    cancelled.searchParams.set('state', new URL(await one.start()).searchParams.get('state') ?? '');
    expect(locationOf(await one.go(cancelled.href))).toBe(`${SITE}/?sign-in=cancelled`);
    expect(locationOf(await one.signIn())).toBe(`${SITE}/?sign-in=refused`);
    provider.subject = 'person-2';
    expect(locationOf(await one.signIn())).toBe(`${SITE}/orders`);

    let down = true;
    const site = server({ fetch: async (url, init) => { if (down) throw new Error('down'); return provider.fetch(url, init); } });
    expect(locationOf(await browser(site).go('/sign-in/start'))).toBe(`${SITE}/?sign-in=unavailable`);
    // The failure is not kept.
    down = false;
    expect(locationOf(await browser(site).signIn())).toBe(`${SITE}/orders`);
  });

  test('it does not start until the site says who may enter', () => {
    const { allow: _allow, ...without } = { allow: 'everyone' as const, site: SITE, issuer: ISSUER, clientId: CLIENT, clientSecret: CLIENT_SECRET, store, sessionCookie: (session: string) => sessionCookie(session) };
    for (const allow of [undefined, true, 'anyone', '']) {
      expect(() => createSignIn({ ...without, allow } as unknown as SignInOptions)).toThrow('who may enter');
    }
  });

  test('an issuer that serves many organisations needs a check of its own, and "everyone" is refused', async () => {
    const many = 'https://login.microsoftonline.com/organizations/v2.0';
    const metadata = async (): Promise<Response> => Response.json({ issuer: 'https://login.microsoftonline.com/{tenantid}/v2.0', authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, jwks_uri: `${ISSUER}/keys` });
    expect(locationOf(await browser(server({ issuer: many, fetch: metadata, allow: 'everyone' })).go('/sign-in/start'))).toBe(`${SITE}/?sign-in=unavailable`);
    expect(logged.join('\n')).toContain('many organisations');
    expect(locationOf(await browser(server({ issuer: many, fetch: metadata, allow: claims => claims['tid'] === 'example-tenant' })).go('/sign-in/start'))).toStartWith(`${ISSUER}/authorize`);
  });

  test('each sign-in has a new session, the old one of this browser is ended, and the subject stays', async () => {
    const one = browser(server());
    one.jar.set(SESSION_COOKIE, `company-id~${'p'.repeat(43)}.${'q'.repeat(43)}`);
    await one.signIn();
    const first = one.jar.get(SESSION_COOKIE) ?? '';
    expect(first).not.toContain('ppp');
    const { subject } = await one.session();
    await one.signIn();
    expect(one.jar.get(SESSION_COOKIE)).not.toBe(first);
    expect((await one.session()).subject).toBe(subject ?? 'none');
    expect(await server().signIn.adapter.token(first.replace('company-id~', ''))).toBeUndefined();
    // Someone else has another subject.
    provider.subject = 'person-2';
    await one.signIn();
    expect((await one.session()).subject).not.toBe(subject ?? 'none');
  });

  test('other addresses, other methods and too many requests are refused, and a wrong setting stops the start', async () => {
    const { signIn } = server({ over: request => request.url.endsWith('/leave') });
    expect((await signIn.handle(new Request(`${SITE}/sign-in/toString`))).status).toBe(404);
    expect((await signIn.handle(new Request(`${SITE}/sign-in/start`, { method: 'POST' }))).status).toBe(405);
    expect((await signIn.handle(new Request(`${SITE}/sign-in/leave`))).status).toBe(429);
    expect(signIn.owns('/sign-in-help')).toBe(false);
    expect(() => server({ site: 'http://site.example' })).toThrow('https origin');
    expect(() => server({ site: `${SITE}/` })).toThrow('https origin');
    expect(() => server({ clientSecret: '' })).toThrow('empty');
    expect(() => server({ scope: 'email' })).toThrow('openid');
    const was = process.env['NODE_ENV'];
    process.env['NODE_ENV'] = 'production';
    try {
      expect(() => developmentStore()).toThrow('development only');
    } finally {
      if (was === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = was;
    }
  });
});

describe('a token that is dropped is revoked', () => {
  const live = (): string[] => [...provider.refreshTokens].filter(([, good]) => good).map(([token]) => token);
  const revoked = (): number => provider.asked.filter(text => text.startsWith('revoke refresh-')).length;

  test('when a new sign-in replaces the one this browser had', async () => {
    const one = browser(server());
    await one.signIn();
    const [old = ''] = live();
    await one.signIn();
    expect(provider.asked).toContain(`revoke ${old}`);
    expect(live()).toHaveLength(1);
    expect((await one.call()).status).toBe(200);
  });

  test('and a revocation that fails, or never answers, does not stop the sign-in', async () => {
    const one = browser(server());
    await one.signIn();
    for (const fault of [() => new Response(null, { status: 503 }), (): Response => { throw new Error('no network'); }, () => new Promise<Response>(() => undefined)]) {
      provider.revokeFault = fault;
      const before = one.jar.get(SESSION_COOKIE);
      expect(locationOf(await one.signIn())).toBe(`${SITE}/orders`);
      expect(one.jar.get(SESSION_COOKIE)).not.toBe(before);
      expect((await one.call()).status).toBe(200);
    }
    expect(logged.join('\n')).toContain('could not be revoked');
    expectNoSecrets();
  });

  test("with revokeReplaced: false the same person's old token is left, and another person's is still revoked", async () => {
    const one = browser(server({ revokeReplaced: false }));
    await one.signIn();
    await one.signIn();
    expect(revoked()).toBe(0);
    provider.subject = 'person-2';
    await one.signIn();
    expect(revoked()).toBe(1);
  });

  test('when "allow" refuses the person, or fails', async () => {
    expect(locationOf(await browser(server({ allow: () => false })).signIn())).toBe(`${SITE}/?sign-in=refused`);
    expect(live()).toEqual([]);
    expect(locationOf(await browser(server({ allow: () => { throw new Error('cannot tell'); } })).signIn())).toBe(`${SITE}/?sign-in=unavailable`);
    expect(live()).toEqual([]);
    expect(revoked()).toBe(2);
  });

  test('when the store cannot keep a new sign-in, and the one before stays', async () => {
    const one = browser(server());
    await one.signIn();
    const [before] = live();
    const good = store;
    store = { ...good, set: async (key, ...rest) => { if (key.startsWith('sign-in:')) throw new Error('store down'); return good.set(key, ...rest); } };
    const broken = server();
    const other = browser(broken);
    for (const [name, value] of one.jar) other.jar.set(name, value);
    expect(locationOf(await other.signIn())).toBe(`${SITE}/?sign-in=unavailable`);
    expect(live()).toEqual([before ?? '']);
    expect((await one.call()).status).toBe(200);
  });

  test('when the store cannot end the old session, the new sign-in still holds', async () => {
    const one = browser(server());
    await one.signIn();
    const good = store;
    store = { ...good, take: async key => { if (key.startsWith('sign-in:')) throw new Error('store down'); return good.take(key); } };
    const other = browser(server());
    for (const [name, value] of one.jar) other.jar.set(name, value);
    expect(locationOf(await other.signIn())).toBe(`${SITE}/orders`);
    expect((await other.call()).status).toBe(200);
    expect(logged.join('\n')).toContain('could not be ended');
  });

  test('when a refresh answers for someone else: the new token and the old', async () => {
    const one = browser(server());
    await one.signIn();
    provider.expire();
    provider.refreshSubject = 'person-2';
    expect((await one.call()).status).toBe(401);
    expect(live()).toEqual([]);
    expect(revoked()).toBe(2);
  });

  test('when the store cannot keep what a refresh gave, unless it already holds that token', async () => {
    const one = browser(server());
    await one.signIn();
    const session = (one.jar.get(SESSION_COOKIE) ?? '').replace('company-id~', '');
    const good = store;
    store = { ...good, set: async (key, ...rest) => { if (key.startsWith('sign-in:')) throw new Error('store down'); return good.set(key, ...rest); } };
    await expect(server().signIn.adapter.refresh(session)).rejects.toThrow('store down');
    expect(live()).toEqual([]);
    expect(revoked()).toBe(1);
    // A provider that does not rotate gives no new token: the one kept is still good, and is left alone.
    provider.fault = () => Response.json({ access_token: 'access-again', token_type: 'bearer' });
    await expect(server().signIn.adapter.refresh(session)).rejects.toThrow('store down');
    expect(revoked()).toBe(1);
  });

  test('when the provider asks the person to sign in again', async () => {
    const one = browser(server());
    await one.signIn();
    provider.expire();
    provider.fault = () => Response.json({ error: 'interaction_required' }, { status: 400 });
    expect((await one.call()).status).toBe(401);
    expect(live()).toEqual([]);
  });
});

describe('refresh', () => {
  const refreshes = (): number => provider.asked.filter(one => one === 'refresh_token').length;

  test('two calls at once with an expired token share one refresh, and the cookie is new', async () => {
    const one = browser(server());
    await one.signIn();
    const old = one.jar.get(SESSION_COOKIE);
    const { subject } = await one.session();
    provider.expire();
    const answers = await Promise.all([one.call(), one.call()]);
    expect(answers.map(answer => answer.status)).toEqual([200, 200]);
    expect(refreshes()).toBe(1);
    expect(one.jar.get(SESSION_COOKIE)).not.toBe(old);
    expect(one.jar.get(SESSION_COOKIE)).toStartWith('company-id~');
    expect((await one.session()).subject).toBe(subject ?? 'none');
    // The rotated refresh token is the one used next.
    provider.expire();
    expect((await one.call()).status).toBe(200);
    expect(refreshes()).toBe(2);
    expectNoSecrets();
  });

  test('two copies of the server send the refresh token once, and the late one is told to try again', async () => {
    const [first, second] = [server(), server()];
    const one = browser(first);
    await one.signIn();
    provider.expire();
    provider.beforeRefresh = () => new Promise(done => setTimeout(done, 150));
    const answers = await Promise.all([one.call(first), one.call(second)]);
    expect(answers.map(answer => answer.status).sort()).toEqual([200, 409]);
    expect(refreshes()).toBe(1);
    expect((await one.call(second)).status).toBe(200);
    expectNoSecrets();
  });

  test('a refused refresh signs out', async () => {
    const one = browser(server());
    await one.signIn();
    provider.expire();
    for (const token of provider.refreshTokens.keys()) provider.refreshTokens.set(token, false);
    const answer = await one.call();
    expect(answer.status).toBe(401);
    expect(one.jar.has(SESSION_COOKIE)).toBe(false);
    expect(await one.session()).toEqual({ signedIn: false });
    expectNoSecrets();
  });

  test('a provider that cannot answer signs no one out', async () => {
    const one = browser(server());
    await one.signIn();
    provider.expire();
    for (const fault of [() => new Response('down', { status: 503 }), () => Response.json({ error: 'temporarily_unavailable' }, { status: 503 }), (): Response => { throw new Error('no network'); }]) {
      provider.fault = fault;
      expect((await one.call()).status).toBe(503);
      expect(one.jar.has(SESSION_COOKIE)).toBe(true);
    }
    provider.fault = undefined;
    expect((await one.call()).status).toBe(200);
  });

  test('a refresh that answers for someone else ends the sign-in', async () => {
    const one = browser(server());
    await one.signIn();
    provider.expire();
    provider.refreshSubject = 'person-2';
    expect((await one.call()).status).toBe(401);
    expect(await one.session()).toEqual({ signedIn: false });
  });

  test('a sign-out during a refresh on another copy holds, and what the refresh made is revoked', async () => {
    const { adapter } = server().signIn;
    const one = browser(server());
    await one.signIn();
    const session = (one.jar.get(SESSION_COOKIE) ?? '').replace('company-id~', '');
    provider.beforeRefresh = async () => {
      await server().signIn.adapter.signOut(session);
      // The provider answers this refresh all the same: the two crossed on the way.
      for (const token of provider.refreshTokens.keys()) provider.refreshTokens.set(token, true);
    };
    expect(await adapter.refresh(session)).toBeUndefined();
    expect(await adapter.token(session)).toBeUndefined();
    expect(await adapter.justRenewed(session)).toBe(false);
    expect(provider.asked.filter(text => text.startsWith('revoke '))).toHaveLength(2);
  });

  test('a sign-in ends when its time is up, however often it was refreshed', async () => {
    const { adapter } = server().signIn;
    const one = browser(server({ lasts: 1 }));
    await one.signIn();
    const session = (one.jar.get(SESSION_COOKIE) ?? '').replace('company-id~', '');
    const next = (await adapter.refresh(session)) ?? '';
    expect(await adapter.token(next)).toStartWith('access-');
    await Bun.sleep(1100);
    expect(await adapter.token(next)).toBeUndefined();
    expect(await adapter.refresh(next)).toBeUndefined();
  });
});

describe('sign-out', () => {
  test('ends the session here, revokes the refresh token, then leaves the provider with no token in the address', async () => {
    const one = browser(server());
    await one.signIn();
    const old = one.jar.get(SESSION_COOKIE) ?? '';
    // A link to /leave signs no one out by itself.
    expect(locationOf(await one.go('/sign-in/leave'))).toBe(`${SITE}/`);
    expect((await one.session()).signedIn).toBe(true);
    expect(await (await one.signOut()).json()).toEqual({ signedIn: false });
    expect(one.jar.has(SESSION_COOKIE)).toBe(false);
    expect(provider.asked.filter(text => text.startsWith('revoke refresh-'))).toHaveLength(1);
    // A copied cookie is worth nothing, on any copy of the server.
    const thief = browser(server());
    thief.jar.set(SESSION_COOKIE, old);
    expect((await thief.call()).status).toBe(401);
    const away = new URL(locationOf(await one.go('/sign-in/leave')));
    expect(away.origin + away.pathname).toBe(`${ISSUER}/logout`);
    expect(Object.fromEntries(away.searchParams)).toEqual({ post_logout_redirect_uri: `${SITE}/`, client_id: CLIENT });
    expectNoSecrets();
  });

  test('the session a refresh replaced ends the new one too', async () => {
    const { adapter } = server().signIn;
    const one = browser(server());
    await one.signIn();
    const session = (one.jar.get(SESSION_COOKIE) ?? '').replace('company-id~', '');
    const next = (await adapter.refresh(session)) ?? '';
    expect(await adapter.justRenewed(session)).toBe(true);
    expect(await adapter.token(session)).toBeUndefined();
    await adapter.signOut(session);
    expect(await adapter.token(next)).toBeUndefined();
    expect(await adapter.justRenewed(session)).toBe(false);
  });

  test('a provider with no sign-out address or no revocation is left alone', async () => {
    provider.metadata = { end_session_endpoint: undefined, revocation_endpoint: undefined };
    const one = browser(server({ signedOut: '/goodbye' }));
    await one.signIn();
    expect((await one.signOut()).status).toBe(200);
    expect(locationOf(await one.go('/sign-in/leave'))).toBe(`${SITE}/goodbye`);
    expect(provider.asked).toEqual(['authorization_code']);
  });
});

describe('the recipe as files', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-oidc-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  test('the card passes the check, and its code starts beside the settings file with the release', () => {
    const root = join(import.meta.dir, '..', '..', '..');
    cpSync(join(root, 'definition'), join(tmp, 'definition'), { recursive: true });
    cpSync(join(RECIPE, 'providers'), join(tmp, 'definition', 'providers'), { recursive: true });
    cpSync(RECIPE, join(tmp, 'site'), { recursive: true });
    const release = join(tmp, 'site', 'node_modules', '@inregister', 'release');
    mkdirSync(release, { recursive: true });
    writeFileSync(join(release, 'package.json'), JSON.stringify({ name: '@inregister/release', type: 'module', exports: { './gateway': './gateway.ts' } }));
    writeFileSync(join(release, 'gateway.ts'), `export * from ${JSON.stringify(join(root, 'packages', 'gateway', 'src', 'index.ts'))};\n`);
    symlinkSync(join(root, 'node_modules', 'openid-client'), join(tmp, 'site', 'node_modules', 'openid-client'));
    const env = { PATH: process.env['PATH'] ?? '', SITE_ORIGIN: SITE, OIDC_ISSUER: ISSUER, OIDC_CLIENT_ID: CLIENT, OIDC_CLIENT_SECRET: CLIENT_SECRET };
    const run = (given: Record<string, string>) => Bun.spawnSync([process.execPath, '-e', `console.log(Object.keys(await import(${JSON.stringify(join(tmp, 'site', 'providers', 'company-id.ts'))})).sort().join())`], { env: given });
    expect(run(env).stdout.toString().trim()).toBe('justRenewed,refresh,signOut,subject,token');
    const { OIDC_CLIENT_SECRET: _left, ...without } = env;
    expect(run(without).stderr.toString()).toContain('OIDC_CLIENT_SECRET is not set.');

    // The sample definition reads its code and registrations from the folders beside it.
    for (const folder of ['packages', 'recipes', 'registered']) symlinkSync(join(root, folder), join(tmp, folder));
    const check = Bun.spawnSync([process.execPath, join(root, 'packages', 'check', 'src', 'cli.ts'), join(tmp, 'definition')]);
    expect(check.stdout.toString() + check.stderr.toString()).toContain('0 errors, 0 warnings');
    // The card was read, and not passed over.
    expect(Object.keys(loadDefinition(join(tmp, 'definition')).providers ?? {})).toEqual(['company-id']);
  });

  test('recipe.json has the shape of a sign-in recipe and names files that are there, and the README is short', () => {
    const recipe = JSON.parse(readFileSync(join(RECIPE, 'recipe.json'), 'utf8')) as { name: string; kind: string; purpose: string; matches: { library: string; parity: null; reason: string }[]; parity: null; reason: string; files: string[]; notes: string };
    expect([recipe.name, recipe.kind, recipe.parity]).toEqual(['sign-in-oidc', 'sign-in', null]);
    expect(recipe.matches.map(match => match.library)).toEqual(['openid-client']);
    for (const text of [recipe.purpose, recipe.reason, recipe.notes]) expect(text).not.toBe('');
    for (const file of recipe.files) expect(readFileSync(join(RECIPE, file), 'utf8')).not.toBe('');
    expect(readFileSync(join(RECIPE, 'README.md'), 'utf8').split('\n').length).toBeLessThan(80);
  });
});
