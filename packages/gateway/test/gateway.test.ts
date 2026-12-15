import { describe, expect, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { MAX_INPUT, clearSessionCookie, createGateway, goesThroughGateway, sessionCookie } from '../src/index.ts';
import type { GatewayContract, GatewayOptions, SessionAdapter } from '../src/index.ts';

/**
 * Every value here is made up for the test. The "token" strings are stand-ins, never a real secret, and the identity
 * provider below is a stand-in that only knows two sessions.
 */
const SITE_TOKEN = 'stand-in-site-token';
const SITE = 'https://site.example';

const returnsName = { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } as const;
const apis: Record<string, Api> = {
  cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
  account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'stand-in-id' } },
  own: { purpose: 'The site session, passed through.', base: { $setting: 'own.url' }, session: { source: 'visitor-session' } },
  open: { purpose: 'A public API.', base: { $setting: 'open.url' } },
};
const calls: Record<string, Call> = {
  'cms.entry': { purpose: 'One entry.', backend: { method: 'GET', path: '/entries/{slug}', api: 'cms' }, takes: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] }, returns: returnsName },
  'cms.members': { purpose: 'Members-only content.', backend: { method: 'GET', path: '/members', api: 'cms' }, returns: returnsName },
  'cms.write': { purpose: 'Writes content.', backend: { method: 'POST', path: '/entries', api: 'cms' }, takes: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }, returns: returnsName },
  'account.me': { purpose: 'Who I am.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: returnsName },
  'own.me': { purpose: 'Who I am, from the site session.', backend: { method: 'GET', path: '/me', api: 'own' }, returns: returnsName },
  'open.list': { purpose: 'A public list.', backend: { method: 'GET', path: '/list', api: 'open' }, returns: returnsName },
  'plans.list': { purpose: 'The own backend.', backend: { method: 'GET', path: '/v2/pricing/plans' }, returns: returnsName },
};
const contract: GatewayContract = {
  calls,
  apis,
  providers: ['stand-in-id'],
  pages: { 'account-page': { needs: 'signed-in', data: { me: { call: 'account.me' }, extra: { call: 'cms.members' } } }, 'home-page': { data: { entry: { call: 'cms.entry' } } } },
};

/** A stand-in identity provider: two sessions it knows, one that has run out and can be renewed, and a log of what it was asked. */
function standInProvider(): SessionAdapter & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    async token(session) {
      asked.push(`token:${session}`);
      return { 'session-good': 'backend-token-good', 'session-old': 'backend-token-old', 'session-new': 'backend-token-new' }[session];
    },
    async refresh(session) {
      asked.push(`refresh:${session}`);
      return session === 'session-old' ? 'session-new' : undefined;
    },
    async signOut(session) {
      asked.push(`signOut:${session}`);
    },
  };
}

interface Sent {
  readonly url: string;
  readonly init: RequestInit;
}

/** A stand-in API. `answer` decides each answer from the request; every request is kept. */
function standInApi(answer: (sent: Sent) => Response = () => Response.json({ name: 'Ada' }, { headers: { 'set-cookie': 'api-cookie=1' } })): { sent: Sent[]; fetch: NonNullable<GatewayOptions['fetch']> } {
  const sent: Sent[] = [];
  return {
    sent,
    fetch: async (url, init) => {
      const one = { url, init };
      sent.push(one);
      return answer(one);
    },
  };
}

function gateway(extra: Partial<GatewayOptions> = {}, api = standInApi(), provider = standInProvider()) {
  const made = createGateway({
    contract,
    settings: { 'cms.url': 'https://cms.example', 'account.url': 'https://account.example', 'own.url': 'https://own.example', 'open.url': 'https://open.example' },
    secrets: { 'cms.token': SITE_TOKEN },
    adapters: { 'stand-in-id': provider },
    fetch: api.fetch,
    ...extra,
  });
  return { gateway: made, api, provider };
}

function callRequest(name: string, input: unknown = {}, headers: Record<string, string> = {}): Request {
  return new Request(`${SITE}/ir-gateway/call/${encodeURIComponent(name)}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ input }) });
}

const cookieFor = (session: string): Record<string, string> => ({ cookie: `__Host-ir-session=${session}` });

/** Everything the page receives: status, every header and the body, as one text to search. */
async function everything(response: Response): Promise<string> {
  return `${response.status}\n${[...response.headers.entries()].map(([name, value]) => `${name}: ${value}`).join('\n')}\n${await response.text()}`;
}

describe('the gateway keeps every token on the server', () => {
  test('a site token goes to the API in a header, and nothing the page receives holds it', async () => {
    const { gateway: made, api } = gateway();
    const response = await made.handle(callRequest('cms.entry', { slug: 'about' }));
    expect(response.status).toBe(200);
    expect(api.sent[0]?.url).toBe('https://cms.example/entries/about');
    expect((api.sent[0]?.init.headers as Record<string, string>)['authorization']).toBe(`Bearer ${SITE_TOKEN}`);
    const seen = await everything(response);
    expect(seen).not.toContain(SITE_TOKEN);
    // The API's own cookie never reaches the page.
    expect(seen).not.toContain('api-cookie');
    expect(JSON.parse(seen.split('\n').at(-1) ?? '')).toEqual({ name: 'Ada' });
  });

  test("a visitor's backend token goes to the API, and the page sees only the answer", async () => {
    const { gateway: made, api } = gateway();
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-good')));
    expect(response.status).toBe(200);
    expect((api.sent[0]?.init.headers as Record<string, string>)['authorization']).toBe('Bearer backend-token-good');
    const seen = await everything(response);
    expect(seen).not.toContain('backend-token-good');
    expect(seen).not.toContain('session-good');
  });

  test('an error never says a token: a missing secret is named, not shown', async () => {
    const { gateway: made } = gateway({ secrets: {} });
    const response = await made.handle(callRequest('cms.entry', { slug: 'about' }));
    expect(response.status).toBe(500);
    expect(((await response.json()) as { error: string }).error).toContain('"cms.token"');
  });

  test('the incoming request is never passed on: not its cookie, not its own Authorization', async () => {
    const { gateway: made, api } = gateway();
    await made.handle(callRequest('cms.entry', { slug: 'about' }, { cookie: 'other=1', authorization: 'Bearer from-the-page' }));
    const headers = api.sent[0]?.init.headers as Record<string, string>;
    expect(Object.keys(headers).sort()).toEqual(['authorization']);
    expect(headers['authorization']).toBe(`Bearer ${SITE_TOKEN}`);
  });
});

describe('the gateway forwards only named calls, to their own API', () => {
  test('a name the contract does not have is refused, and nothing is sent', async () => {
    const { gateway: made, api } = gateway();
    expect((await made.handle(callRequest('cms.secrets'))).status).toBe(404);
    expect((await made.handle(callRequest('__proto__'))).status).toBe(404);
    expect(api.sent).toHaveLength(0);
  });

  test('a public call and a call to the own backend do not go through the gateway', async () => {
    const { gateway: made, api } = gateway();
    expect((await made.handle(callRequest('open.list'))).status).toBe(404);
    expect((await made.handle(callRequest('plans.list'))).status).toBe(404);
    expect(api.sent).toHaveLength(0);
    expect(goesThroughGateway(contract, 'open.list')).toBe(false);
    expect(goesThroughGateway(contract, 'plans.list')).toBe(false);
    expect(goesThroughGateway(contract, 'cms.entry')).toBe(true);
  });

  test('an input cannot move the call to another address', async () => {
    const { gateway: made, api } = gateway();
    for (const slug of ['../../admin', '//evil.example/x', '@evil.example', 'x?token=1#y']) {
      const response = await made.handle(callRequest('cms.entry', { slug }));
      expect(response.status).toBe(200);
    }
    for (const sent of api.sent) expect(new URL(sent.url).origin).toBe('https://cms.example');
    for (const slug of ['..', '.', '']) expect((await made.handle(callRequest('cms.entry', { slug }))).status).toBe(400);
  });

  test('an input that does not fit what the call takes is refused before anything is sent', async () => {
    const { gateway: made, api } = gateway();
    expect((await made.handle(callRequest('cms.entry', { slug: 7 }))).status).toBe(400);
    expect((await made.handle(callRequest('cms.members', { extra: 1 }))).status).toBe(400);
    expect(api.sent).toHaveLength(0);
  });

  test('a redirect from the API is not followed', async () => {
    const api = standInApi(() => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } }));
    const { gateway: made } = gateway({}, api);
    const response = await made.handle(callRequest('cms.entry', { slug: 'about' }));
    expect(response.status).toBe(502);
    expect(api.sent[0]?.init.redirect).toBe('manual');
    expect(api.sent).toHaveLength(1);
  });

  test('a page on another site cannot call it with the visitor cookie, and a form post is refused', async () => {
    const { gateway: made, api } = gateway();
    const crossSite = await made.handle(callRequest('account.me', {}, { ...cookieFor('session-good'), origin: 'https://evil.example' }));
    expect(crossSite.status).toBe(403);
    const form = await made.handle(new Request(`${SITE}/ir-gateway/call/account.me`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...cookieFor('session-good') }, body: 'input=1' }));
    expect(form.status).toBe(415);
    expect((await made.handle(new Request(`${SITE}/ir-gateway/call/account.me`, { method: 'GET' }))).status).toBe(405);
    expect(api.sent).toHaveLength(0);
  });
});

describe('a refused call is refreshed once, never in a loop', () => {
  test('a run-out session is refreshed once, tried once more, and the new cookie is HttpOnly, Secure and SameSite', async () => {
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    const { gateway: made, provider } = gateway({}, api);
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(response.status).toBe(200);
    expect(api.sent).toHaveLength(2);
    expect(provider.asked.filter(item => item.startsWith('refresh'))).toEqual(['refresh:session-old']);
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toStartWith('__Host-ir-session=session-new;');
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(cookie).toContain(flag);
  });

  test('an API that refuses every time gets two tries and one refresh, then the visitor is signed out', async () => {
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made, provider } = gateway({}, api);
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'signed-out' });
    expect(api.sent).toHaveLength(2);
    expect(provider.asked.filter(item => item.startsWith('refresh'))).toHaveLength(1);
    expect(provider.asked).toContain('signOut:session-new');
    expect(response.headers.get('set-cookie')).toBe(clearSessionCookie());
  });

  test('a session the provider cannot renew is one try, no second, then signed out', async () => {
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made, provider } = gateway({}, api);
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-good')));
    expect(response.status).toBe(401);
    expect(api.sent).toHaveLength(1);
    expect(provider.asked.filter(item => item.startsWith('refresh'))).toEqual(['refresh:session-good']);
  });

  test("a site token the API refuses is the site's to fix: the visitor is not signed out", async () => {
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made } = gateway({}, api);
    const response = await made.handle(callRequest('cms.entry', { slug: 'about' }, cookieFor('session-good')));
    expect(response.status).toBe(502);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(api.sent).toHaveLength(1);
  });
});

describe('a page that needs a signed-in visitor cannot be reached by calling its API directly', () => {
  test("the page's calls are refused with no session, and nothing is sent", async () => {
    const { gateway: made, api } = gateway();
    expect((await made.handle(callRequest('account.me'))).status).toBe(401);
    expect((await made.handle(callRequest('cms.members'))).status).toBe(401);
    expect((await made.handle(callRequest('account.me', {}, cookieFor('a-session-no-one-made')))).status).toBe(401);
    expect(api.sent).toHaveLength(0);
  });

  test('with a session, the same calls go', async () => {
    const { gateway: made } = gateway();
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-good')))).status).toBe(200);
    expect((await made.handle(callRequest('cms.members', {}, cookieFor('session-good')))).status).toBe(200);
  });

  test('a session, but not the cookie: a bearer is read only when the site turns it on', async () => {
    const plain = gateway().gateway;
    expect((await plain.handle(callRequest('account.me', {}, { authorization: 'Bearer session-good' }))).status).toBe(401);
    const bearer = gateway({ bearer: true }).gateway;
    expect((await bearer.handle(callRequest('account.me', {}, { authorization: 'Bearer session-good' }))).status).toBe(200);
  });
});

describe('session and sign-out', () => {
  test('the session answer says signed in or not, and nothing else', async () => {
    const { gateway: made } = gateway();
    const yes = await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('session-good') }));
    expect(await yes.json()).toEqual({ signedIn: true });
    const no = await made.handle(new Request(`${SITE}/ir-gateway/session`));
    expect(await no.json()).toEqual({ signedIn: false });
    expect(yes.headers.get('cache-control')).toBe('no-store');
  });

  test('sign-out ends the session at the provider and clears the cookie', async () => {
    const { gateway: made, provider } = gateway();
    const response = await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-good') }));
    expect(response.status).toBe(200);
    expect(provider.asked).toContain('signOut:session-good');
    const cookie = response.headers.get('set-cookie') ?? '';
    for (const flag of ['Max-Age=0', 'HttpOnly', 'Secure', 'SameSite=Lax']) expect(cookie).toContain(flag);
  });

  test("a site's own sign-in route sets the cookie the same way", () => {
    const cookie = sessionCookie('a b;c', { maxAge: 3600 });
    expect(cookie).toBe('__Host-ir-session=a%20b%3Bc; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600');
  });
});

describe('adapters are named and shaped', () => {
  test('an adapter the definition does not declare is refused when the gateway is made', () => {
    expect(() => createGateway({ contract, adapters: { 'stand-in-id': standInProvider(), other: standInProvider() } })).toThrow('not declared');
  });

  test('an adapter without the fixed shape is refused', () => {
    expect(() => createGateway({ contract, adapters: { 'stand-in-id': { token: async () => 'x' } as unknown as SessionAdapter } })).toThrow('fixed shape');
  });

  test('a provider API with no adapter given is refused', () => {
    expect(() => createGateway({ contract })).toThrow('stand-in-id');
  });
});

describe("the registry's gateway: site tokens only, read-only, rate-limited", () => {
  const only = { sources: ['site-token'] as const, methods: ['GET'], https: true as const };
  function registryGateway(extra: Partial<GatewayOptions> = {}, api = standInApi()) {
    return { gateway: createGateway({ contract, only, settings: { 'cms.url': 'https://cms.example' }, secrets: { 'cms.token': SITE_TOKEN }, fetch: api.fetch, ...extra }), api };
  }

  test('a read of a site-token API goes, from any site, and no cookie is read or set', async () => {
    const { gateway: made, api } = registryGateway();
    const response = await made.handle(callRequest('cms.entry', { slug: 'about' }, { origin: 'https://any-site.example', ...cookieFor('session-good') }));
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await everything(response)).not.toContain(SITE_TOKEN);
    expect(api.sent).toHaveLength(1);
  });

  test('a write, a visitor call and a signed-in page call are refused', async () => {
    const { gateway: made, api } = registryGateway();
    expect((await made.handle(callRequest('cms.write', { name: 'x' }))).status).toBe(403);
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-good')))).status).toBe(403);
    expect((await made.handle(callRequest('cms.members', {}, cookieFor('session-good')))).status).toBe(401);
    expect((await made.handle(new Request(`${SITE}/ir-gateway/session`))).status).toBe(404);
    expect(api.sent).toHaveLength(0);
  });

  test('an API address that is not https is refused', async () => {
    const { gateway: made, api } = registryGateway({ settings: { 'cms.url': 'http://cms.example' } });
    expect((await made.handle(callRequest('cms.entry', { slug: 'about' }))).status).toBe(500);
    expect(api.sent).toHaveLength(0);
  });

  test('a caller over its share is refused before anything is read or sent', async () => {
    let count = 0;
    const { gateway: made, api } = registryGateway({ over: () => ++count > 2 });
    const statuses = [];
    for (let index = 0; index < 4; index += 1) statuses.push((await made.handle(callRequest('cms.entry', { slug: 'about' }))).status);
    expect(statuses).toEqual([200, 200, 429, 429]);
    expect(api.sent).toHaveLength(2);
  });
});

describe('fixes from the security review', () => {
  const ownOnly: GatewayContract = {
    calls: { 'own.me': calls['own.me'] as Call },
    apis: { own: apis['own'] as Api },
    pages: { 'account-page': { needs: 'signed-in', data: { me: { call: 'own.me' } } } },
  };

  test('a session nothing can check is no proof of sign-in: a gateway with only the pass-through refuses to start', () => {
    expect(() => createGateway({ contract: ownOnly, settings: { 'own.url': 'https://own.example' } })).toThrow('cannot check');
  });

  test('with a visitor adapter that checks, any cookie value is still refused', async () => {
    const api = standInApi();
    const made = createGateway({ contract: ownOnly, settings: { 'own.url': 'https://own.example' }, visitor: standInProvider(), fetch: api.fetch });
    expect((await made.handle(callRequest('own.me', {}, cookieFor('anything-at-all')))).status).toBe(401);
    expect(await (await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('anything-at-all') }))).json()).toEqual({ signedIn: false });
    expect(api.sent).toHaveLength(0);
    expect((await made.handle(callRequest('own.me', {}, cookieFor('session-good')))).status).toBe(200);
  });

  test('with only the pass-through and no page needing sign-in, the session answer never says signed in', async () => {
    const made = createGateway({ contract: { calls: ownOnly.calls, apis: apis['own'] === undefined ? {} : { own: apis['own'] } }, settings: { 'own.url': 'https://own.example' }, fetch: standInApi().fetch });
    expect(await (await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('anything-at-all') }))).json()).toEqual({ signedIn: false });
  });

  test('a body with no length is read as a stream, and cut off once it passes the most', async () => {
    let pulled = 0;
    const chunk = new TextEncoder().encode(`{"input":{"slug":"${'x'.repeat(8 * 1024)}`);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += chunk.length;
        // A sender that does not stop for a long time.
        if (pulled > 10 * 1024 * 1024) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const request = new Request(`${SITE}/ir-gateway/call/cms.entry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half' } as RequestInit);
    const { gateway: made, api } = gateway();
    expect((await made.handle(request)).status).toBe(413);
    expect(pulled).toBeLessThan(4 * MAX_INPUT);
    expect(api.sent).toHaveLength(0);
  });

  test('a field the call does not take is refused, __proto__ and constructor too', async () => {
    const { gateway: made, api } = gateway();
    for (const input of [{ slug: 'a', extra: 1 }, JSON.parse('{"slug":"a","__proto__":{"x":1}}') as unknown, { slug: 'a', constructor: 'x' }, { slug: 'a', toString: 'x' }]) {
      expect((await made.handle(callRequest('cms.entry', input))).status).toBe(400);
    }
    expect(api.sent).toHaveLength(0);
  });

  test('a fixed value wins over what the page sends, and only what the call takes is sent', async () => {
    const fixedContract: GatewayContract = {
      ...contract,
      calls: { ...calls, 'cms.list': { purpose: 'A list.', backend: { method: 'GET', path: '/entries', api: 'cms' }, takes: { type: 'object', properties: { order: { type: 'string' }, limit: { type: 'integer' } } }, fixed: { order: 'title' }, returns: returnsName } },
    };
    const api = standInApi();
    const made = createGateway({ contract: fixedContract, settings: { 'cms.url': 'https://cms.example' }, secrets: { 'cms.token': SITE_TOKEN }, adapters: { 'stand-in-id': standInProvider() }, fetch: api.fetch });
    expect((await made.handle(callRequest('cms.list', { order: 'date', limit: 3 }))).status).toBe(200);
    expect(api.sent[0]?.url).toBe('https://cms.example/entries?limit=3&order=title');
  });
});

describe('who is signed in, as an opaque subject (security review)', () => {
  /** The stand-in provider, now able to say whose each session is: two sessions of one person, and one of another. */
  function withSubjects(): SessionAdapter {
    const sessions: Record<string, string> = { 'session-a1': 'ana@example.com', 'session-a2': 'ana@example.com', 'session-b': 'ben@example.com' };
    return {
      token: async session => (sessions[session] === undefined ? undefined : `backend-token-${session}`),
      refresh: async () => undefined,
      signOut: async () => undefined,
      subject: async session => sessions[session],
    };
  }
  const subjectOf = async (made: ReturnType<typeof createGateway>, session: string): Promise<{ signedIn: boolean; subject?: string }> =>
    (await (await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor(session) }))).json()) as { signedIn: boolean; subject?: string };

  test('the session answer carries the same subject for two sessions of one visitor, another for anyone else', async () => {
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': withSubjects() } });
    const first = await subjectOf(made, 'session-a1');
    const again = await subjectOf(made, 'session-a2');
    const other = await subjectOf(made, 'session-b');
    expect(first.signedIn).toBe(true);
    expect(typeof first.subject).toBe('string');
    expect(again.subject).toBe(first.subject);
    expect(other.subject).not.toBe(first.subject);
  });

  test('the subject is a keyed hash: never the email, the session or the token, and not a plain hash of the email', async () => {
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': withSubjects() } });
    const answer = await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('session-a1') }));
    const text = await everything(answer);
    for (const secret of ['ana@example.com', 'session-a1', 'backend-token-session-a1']) expect(text).not.toContain(secret);
    const plain = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ana@example.com'))).toString('hex');
    expect(text).not.toContain(plain.slice(0, 16));
  });

  test('an adapter that cannot say whose a session is gives no subject', async () => {
    const { gateway: made } = gateway();
    expect(await subjectOf(made, 'session-good')).toEqual({ signedIn: true });
  });
});
