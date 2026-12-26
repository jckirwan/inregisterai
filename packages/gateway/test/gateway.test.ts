import { describe, expect, setSystemTime, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { CHECK_KEEP, DEFAULT_CALLS_A_MINUTE, MAX_INPUT, RETRY_STATUS, ROTATED_KEEP, clearSessionCookie, createGateway, goesThroughGateway, sessionCookie } from '../src/index.ts';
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

const SETTINGS = { 'cms.url': 'https://cms.example', 'account.url': 'https://account.example', 'own.url': 'https://own.example', 'open.url': 'https://open.example' };

/** What every test gateway is given: the stand-in provider, and a sign-out hook for the session passed through to "own". */
function baseOptions(api = standInApi(), provider = standInProvider()): GatewayOptions {
  return { contract, settings: SETTINGS, secrets: { 'cms.token': SITE_TOKEN }, adapters: { 'stand-in-id': provider }, endSession: async () => undefined, clientOf: () => 'test-caller', fetch: api.fetch };
}

function gateway(extra: Partial<GatewayOptions> = {}, api = standInApi(), provider = standInProvider()) {
  const made = createGateway({ ...baseOptions(api, provider), ...extra });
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
    for (const slug of ['a/b', 'a..b', '...', '100%', '%2e%2e', '//evil.example/x', '@evil.example', 'x?token=1#y', 'a;b', 'a;..', '..a;b', ';v=1']) {
      const response = await made.handle(callRequest('cms.entry', { slug }));
      expect(response.status).toBe(200);
    }
    for (const sent of api.sent) expect(new URL(sent.url).origin).toBe('https://cms.example');
    expect(new URL(api.sent[0]?.url ?? '').pathname).toBe('/entries/a%2Fb');
    const before = api.sent.length;
    for (const slug of ['..', '.', '', '../../admin', 'a/../b', './a', 'a/..', '..\\admin', '/..', '..;', '..;/admin', '.;a', 'a/..;x=1/b']) expect((await made.handle(callRequest('cms.entry', { slug }))).status).toBe(400);
    expect(api.sent).toHaveLength(before);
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
  test('the session answer says signed in or not, with an opaque subject, and nothing else', async () => {
    const { gateway: made } = gateway();
    const yes = await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('session-good') }));
    expect(await yes.json()).toEqual({ signedIn: true, subject: expect.stringMatching(/^[0-9a-f]{32}$/) });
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
    const made = createGateway({ clientOf: () => 'test-caller', contract: ownOnly, settings: { 'own.url': 'https://own.example' }, visitor: standInProvider(), fetch: api.fetch });
    expect((await made.handle(callRequest('own.me', {}, cookieFor('anything-at-all')))).status).toBe(401);
    expect(await (await made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('anything-at-all') }))).json()).toEqual({ signedIn: false });
    expect(api.sent).toHaveLength(0);
    expect((await made.handle(callRequest('own.me', {}, cookieFor('session-good')))).status).toBe(200);
  });

  test('with only the pass-through and no page needing sign-in, the session answer never says signed in', async () => {
    const made = createGateway({ clientOf: () => 'test-caller', contract: { calls: ownOnly.calls, apis: apis['own'] === undefined ? {} : { own: apis['own'] } }, settings: { 'own.url': 'https://own.example' }, endSession: async () => undefined, fetch: standInApi().fetch });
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
    const made = createGateway({ clientOf: () => 'test-caller', contract: fixedContract, settings: { 'cms.url': 'https://cms.example' }, secrets: { 'cms.token': SITE_TOKEN }, adapters: { 'stand-in-id': standInProvider() }, endSession: async () => undefined, fetch: api.fetch });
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

  test('an adapter that cannot say whose a session is still gives an opaque subject, never the session (security review 2)', async () => {
    const { gateway: made } = gateway();
    expect(await subjectOf(made, 'session-good')).toEqual({ signedIn: true, subject: expect.stringMatching(/^[0-9a-f]{32}$/) });
  });
});

describe('security review 1', () => {
  const sessionRequest = (headers: Record<string, string> = {}): Request => new Request(`${SITE}/ir-gateway/session`, { headers });

  test('only allowed headers leave the gateway: a routing, framing or method header is taken away, with the token in it', async () => {
    const api = standInApi();
    const refused = ['Host', 'Content-Length', 'Transfer-Encoding', 'Connection', 'X-HTTP-Method-Override', 'X-Original-URL', 'X-Forwarded-Host', 'Via', 'True-Client-IP', 'Cookie'];
    const many: GatewayContract = { ...contract, calls: { ...calls, 'cms.entry': { ...(calls['cms.entry'] as Call), headers: Object.fromEntries([...refused, 'X-Api-Version'].map(name => [name, { $setting: 'cms.url' }])) } } };
    expect((await gateway({ contract: many }, api).gateway.handle(callRequest('cms.entry', { slug: 'about' }))).status).toBe(200);
    const sent = Object.keys(api.sent[0]?.init.headers as Record<string, string>).sort();
    expect(sent).toEqual(['authorization', 'x-api-version']);
    const sessionHeader: GatewayContract = { ...contract, apis: { ...apis, cms: { ...(apis['cms'] as Api), session: { source: 'site-token', token: { $secret: 'cms.token' }, header: 'X-Forwarded-Host' } } } };
    await gateway({ contract: sessionHeader }, api).gateway.handle(callRequest('cms.entry', { slug: 'about' }));
    expect(JSON.stringify(api.sent[1]?.init.headers)).not.toContain(SITE_TOKEN);
  });

  test('a site-token call that does more than read is refused on a site gateway too', async () => {
    const { gateway: made, api } = gateway();
    expect((await made.handle(callRequest('cms.write', { name: 'x' }))).status).toBe(403);
    expect(api.sent).toHaveLength(0);
  });

  test(`every route has a default limit per caller: ${DEFAULT_CALLS_A_MINUTE} a minute`, async () => {
    const { gateway: made } = gateway({ clientOf: () => 'one-caller' });
    const statuses: number[] = [];
    for (let index = 0; index < DEFAULT_CALLS_A_MINUTE; index += 1) statuses.push((await made.handle(sessionRequest())).status);
    expect(statuses.every(status => status === 200)).toBe(true);
    expect((await made.handle(sessionRequest())).status).toBe(429);
    expect((await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST' }))).status).toBe(429);
    expect((await made.handle(callRequest('cms.entry', { slug: 'x' }))).status).toBe(429);
    // Another caller has its own share.
    const other = gateway({ clientOf: request => request.headers.get('x-test-client') ?? '' }).gateway;
    expect((await other.handle(sessionRequest({ 'x-test-client': 'two' }))).status).toBe(200);
  });

  test('a session is checked once for many asks at the same time, and the answer is kept a little while', async () => {
    const provider = standInProvider();
    const { gateway: made } = gateway({}, standInApi(), provider);
    await Promise.all(Array.from({ length: 5 }, () => made.handle(sessionRequest(cookieFor('session-good')))));
    await made.handle(sessionRequest(cookieFor('session-good')));
    expect(provider.asked.filter(item => item === 'token:session-good')).toHaveLength(1);
  });

  test('two calls refused at once refresh once, both go through, and the visitor stays signed in', async () => {
    const provider = standInProvider();
    let refreshed = 0;
    const slow: SessionAdapter = { ...provider, refresh: async session => (refreshed += 1, await new Promise(done => setTimeout(done, 20)), provider.refresh(session)) };
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': slow } }, api);
    const answers = await Promise.all([made.handle(callRequest('account.me', {}, cookieFor('session-old'))), made.handle(callRequest('account.me', {}, cookieFor('session-old')))]);
    expect(answers.map(answer => answer.status)).toEqual([200, 200]);
    expect(refreshed).toBe(1);
    expect(provider.asked.filter(item => item.startsWith('signOut'))).toEqual([]);
  });

  test('a bearer caller is never refreshed: it is told its session ran out', async () => {
    const provider = standInProvider();
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made } = gateway({ bearer: true }, api, provider);
    expect((await made.handle(callRequest('account.me', {}, { authorization: 'Bearer session-old' }))).status).toBe(401);
    expect(provider.asked.filter(item => item.startsWith('refresh'))).toEqual([]);
  });

  test('a session goes only to the adapter that issued it', async () => {
    const first = standInProvider();
    const second = standInProvider();
    const two: GatewayContract = { ...contract, providers: ['stand-in-id', 'other-id'], apis: { ...apis, other: { purpose: 'Another.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'other-id' } } } };
    const { gateway: made } = gateway({ contract: two, adapters: { 'stand-in-id': first, 'other-id': second } });
    const named = sessionCookie('session-good', { adapter: 'stand-in-id' }).split(';')[0] as string;
    expect(await (await made.handle(sessionRequest({ cookie: named }))).json()).toMatchObject({ signedIn: true });
    await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: { cookie: named } }));
    expect(second.asked).toEqual([]);
    // With two adapters, a session that does not say whose it is goes to neither.
    expect(await (await made.handle(sessionRequest(cookieFor('session-good')))).json()).toEqual({ signedIn: false });
    expect(second.asked).toEqual([]);
  });

  test('a session passed through as it is needs a sign-out hook, which sign-out calls', async () => {
    const { endSession: _given, ...without } = baseOptions();
    expect(() => createGateway(without)).toThrow(/sign-out/);
    const ended: string[] = [];
    const { gateway: made } = gateway({ endSession: async session => void ended.push(session) });
    await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: { cookie: sessionCookie('own-session', { adapter: 'visitor' }).split(';')[0] as string } }));
    expect(ended).toEqual(['own-session']);
  });

  test('an http address is refused unless it is this machine', async () => {
    const api = standInApi();
    expect((await gateway({ settings: { ...SETTINGS, 'cms.url': 'http://cms.example' } }, api).gateway.handle(callRequest('cms.entry', { slug: 'x' }))).status).toBe(500);
    expect(api.sent).toHaveLength(0);
    for (const local of ['http://localhost:8080', 'http://127.0.0.1:8080', 'http://[::1]:8080']) {
      expect((await gateway({ settings: { ...SETTINGS, 'cms.url': local } }, api).gateway.handle(callRequest('cms.entry', { slug: 'x' }))).status).toBe(200);
    }
  });

  test('a subject key shorter than 32 bytes is refused', () => {
    expect(() => createGateway({ ...baseOptions(), subjectKey: 'secret' })).toThrow(/32/);
    expect(() => createGateway({ ...baseOptions(), subjectKey: 'x'.repeat(32) })).not.toThrow();
  });

  test('a session cookie must be a __Host- cookie, and a renewed one keeps its Max-Age', async () => {
    expect(() => createGateway({ ...baseOptions(), cookie: 'session' })).toThrow(/__Host-/);
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    const { gateway: made } = gateway({ maxAge: 3600 }, api);
    const answer = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(answer.headers.get('set-cookie')).toContain('Max-Age=3600');
  });

  test('a refused origin and a signed-out call are logged by name and host, never the session', async () => {
    const lines: string[] = [];
    const { gateway: made } = gateway({ log: line => void lines.push(line) });
    await made.handle(callRequest('account.me', {}, { origin: 'https://evil.example', ...cookieFor('session-good') }));
    await made.handle(callRequest('account.me', {}, cookieFor('session-nobody')));
    expect(lines.some(line => line.includes('evil.example') && line.includes('403'))).toBe(true);
    expect(lines.some(line => line.includes('account.me') && line.includes('401'))).toBe(true);
    expect(lines.join('\n')).not.toContain('session-');
  });

  test('a body that never ends is cut off after its wait', async () => {
    const { gateway: made } = gateway({ bodyWait: 50 });
    const stream = new ReadableStream<Uint8Array>({ start: controller => controller.enqueue(new TextEncoder().encode('{"input":')) });
    const answer = await made.handle(new Request(`${SITE}/ir-gateway/call/cms.entry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' } as RequestInit));
    expect(answer.status).toBe(408);
  });
});

describe('commit review of the gateway', () => {
  const sessionRequest = (headers: Record<string, string> = {}): Request => new Request(`${SITE}/ir-gateway/session`, { headers });

  test('a gateway that cannot tell callers apart does not start: no key from client headers, no one shared bucket', async () => {
    const { clientOf: _given, ...without } = baseOptions();
    expect(() => createGateway(without)).toThrow(/clientOf/);
    // Forged forwarding headers make no difference to who the caller is.
    const { gateway: made } = gateway({ clientOf: () => 'socket-address' });
    for (let index = 0; index < DEFAULT_CALLS_A_MINUTE; index += 1) await made.handle(sessionRequest({ 'x-forwarded-for': `10.0.${index >> 8}.${index & 255}` }));
    expect((await made.handle(sessionRequest({ 'x-forwarded-for': '10.99.99.99' }))).status).toBe(429);
  });

  test('a cross-site request is refused before it counts against the caller', async () => {
    const { gateway: made } = gateway({ clientOf: () => 'one' });
    for (let index = 0; index < DEFAULT_CALLS_A_MINUTE + 5; index += 1) expect((await made.handle(sessionRequest({ origin: 'https://evil.example' }))).status).toBe(403);
    expect((await made.handle(sessionRequest())).status).toBe(200);
  });

  const rotating = () => {
    const provider = standInProvider();
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    return { provider, made: gateway({}, api, provider).gateway };
  };

  test('a stolen old session shown after its rotation gets no new session, no refresh and no sign-out: only "retry" (security review 2)', async () => {
    const { provider, made } = rotating();
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).toBe(200);
    const stolen = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(stolen.status).toBe(RETRY_STATUS);
    expect(stolen.headers.get('ir-retry')).toBe('once');
    expect(await stolen.json()).toEqual({ error: 'retry' });
    expect(stolen.headers.get('set-cookie')).toBeNull();
    expect(provider.asked.filter(item => item === 'refresh:session-old')).toHaveLength(1);
    expect(provider.asked).not.toContain('signOut:session-old');
  });

  test("a browser's late call succeeds on its one retry with the cookie the first answer set", async () => {
    const { made } = rotating();
    const first = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    const renewed = (first.headers.get('set-cookie') ?? '').split(';')[0] as string;
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).toBe(RETRY_STATUS);
    expect((await made.handle(callRequest('account.me', {}, { cookie: renewed }))).status).toBe(200);
  });

  test('the rotated mark lasts a few seconds, and sign-out or forget() clears it', async () => {
    const start = Date.now();
    try {
      const timed = rotating();
      await timed.made.handle(callRequest('account.me', {}, cookieFor('session-old')));
      setSystemTime(new Date(start + ROTATED_KEEP + 1000));
      expect((await timed.made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).not.toBe(RETRY_STATUS);
    } finally {
      setSystemTime();
    }
    const signedOut = rotating();
    await signedOut.made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    await signedOut.made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-old') }));
    expect((await signedOut.made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).not.toBe(RETRY_STATUS);
    const forgotten = rotating();
    await forgotten.made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    forgotten.made.forget('session-old');
    expect((await forgotten.made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).not.toBe(RETRY_STATUS);
  });

  test('a check is kept at most two seconds, is dropped on an upstream 401 or 403, and the site can revoke it', async () => {
    expect(CHECK_KEEP).toBeLessThanOrEqual(2000);
    const provider = standInProvider();
    let status = 200;
    const api = standInApi(() => (status === 200 ? Response.json({ name: 'Ada' }) : new Response(null, { status })));
    const { gateway: made } = gateway({}, api, provider);
    const asks = (): number => provider.asked.filter(item => item === 'token:session-good').length;
    await made.handle(sessionRequest(cookieFor('session-good')));
    made.forget('session-good');
    await made.handle(sessionRequest(cookieFor('session-good')));
    expect(asks()).toBe(2);
    status = 403;
    await made.handle(callRequest('account.me', {}, cookieFor('session-good')));
    await made.handle(sessionRequest(cookieFor('session-good')));
    expect(asks()).toBe(3);
  });
});

describe('security review 2', () => {
  const sessionRequest = (headers: Record<string, string> = {}): Request => new Request(`${SITE}/ir-gateway/session`, { headers });

  test('a caller over its share is not counted further: a minute after its first call it may call again, however much it sent', async () => {
    const start = Date.now();
    try {
      const { gateway: made } = gateway({ clientOf: () => '203.0.113.9' });
      for (let index = 0; index < DEFAULT_CALLS_A_MINUTE; index += 1) await made.handle(sessionRequest());
      // Half a minute on, the caller keeps sending. None of it is kept, so none of it holds the caller back later.
      setSystemTime(new Date(start + 30_000));
      for (let index = 0; index < 2000; index += 1) expect((await made.handle(sessionRequest())).status).toBe(429);
      setSystemTime(new Date(start + 61_000));
      expect((await made.handle(sessionRequest())).status).toBe(200);
    } finally {
      setSystemTime();
    }
  });

  test('every address of one IPv6 /64 shares one share', async () => {
    let next = 0;
    const { gateway: made } = gateway({ clientOf: () => `2001:db8:1:2::${(next += 1).toString(16)}` });
    for (let index = 0; index < DEFAULT_CALLS_A_MINUTE; index += 1) await made.handle(sessionRequest());
    expect((await made.handle(sessionRequest())).status).toBe(429);
    // Another /64 has its own.
    const { gateway: other } = gateway({ clientOf: () => '2001:db8:1:3::1' });
    expect((await other.handle(sessionRequest())).status).toBe(200);
  });

  test('with no subject() from the adapter, the gateway still gives an opaque id for each session', async () => {
    const { gateway: made } = gateway();
    const ask = async (session: string): Promise<{ signedIn: boolean; subject?: string }> => (await (await made.handle(sessionRequest(cookieFor(session)))).json()) as { signedIn: boolean; subject?: string };
    const first = await ask('session-good');
    expect(first.signedIn).toBe(true);
    expect(first.subject).toMatch(/^[0-9a-f]{32}$/);
    expect((await ask('session-good')).subject).toBe(first.subject);
    expect((await ask('session-new')).subject).not.toBe(first.subject);
    expect(JSON.stringify(first)).not.toContain('session-');
  });

  test('a provider cannot be named "visitor", the name the site\'s own adapter has in a cookie', () => {
    const clash: GatewayContract = { ...contract, providers: ['stand-in-id', 'visitor'] };
    expect(() => createGateway({ ...baseOptions(), contract: clash, adapters: { 'stand-in-id': standInProvider(), visitor: standInProvider() } })).toThrow(/"visitor"/);
  });

  test('with more than one adapter, a start warns that cookies must name their issuer, and a sign-out that cannot tell says so', async () => {
    const lines: string[] = [];
    const two: GatewayContract = { ...contract, providers: ['stand-in-id', 'other-id'], apis: { ...apis, other: { purpose: 'Another.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'other-id' } } } };
    const { gateway: made } = gateway({ contract: two, adapters: { 'stand-in-id': standInProvider(), 'other-id': standInProvider() }, log: (line: string) => void lines.push(line) });
    expect(lines.some(line => line.includes('more than one') && line.includes('sessionCookie'))).toBe(true);
    await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-good') }));
    expect(lines.some(line => line.includes('sign-out') && line.includes('names no adapter'))).toBe(true);
    expect(lines.join('\n')).not.toContain('session-good');
  });
});

describe('security review 3', () => {
  const rotatingWith = (lines: string[]) => {
    const provider = standInProvider();
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    return { provider, made: gateway({ log: (line: string) => void lines.push(line) }, api, provider).gateway };
  };

  test('a start warns when no adapter can say whose a session is, unless the site runs as one copy', () => {
    const warned = (extra: Partial<GatewayOptions>, provider = standInProvider()): boolean => {
      const lines: string[] = [];
      gateway({ ...extra, log: (line: string) => void lines.push(line) }, standInApi(), provider);
      return lines.some(line => line.includes('subject()') && line.includes('singleCopy'));
    };
    expect(warned({})).toBe(true);
    expect(warned({ singleCopy: true })).toBe(false);
    expect(warned({}, { ...standInProvider(), subject: async () => 'ada' })).toBe(false);
  });

  test('each "retry" is logged by call name and issuer, never the session', async () => {
    const lines: string[] = [];
    const { made } = rotatingWith(lines);
    await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).toBe(RETRY_STATUS);
    expect(lines.some(line => line.includes('account.me') && line.includes('stand-in-id') && line.includes(String(RETRY_STATUS)))).toBe(true);
    expect(lines.join('\n')).not.toContain('session-');
  });

  test('a rotated session shown three times in its window is taken as theft: it is ended at the adapter and refused', async () => {
    const lines: string[] = [];
    const { provider, made } = rotatingWith(lines);
    await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).toBe(RETRY_STATUS);
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-old')))).status).toBe(RETRY_STATUS);
    const third = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(third.status).toBe(401);
    expect(provider.asked).toContain('signOut:session-old');
    expect(lines.some(line => line.includes('likely theft') && line.includes('stand-in-id'))).toBe(true);
    expect(lines.join('\n')).not.toContain('session-');
  });
});

describe('a secret must be given', () => {
  test('an empty secret stops a site gateway when it is made, naming the secret and no value', () => {
    expect(() => createGateway({ ...baseOptions(), secrets: { 'cms.token': '' } })).toThrow('"cms.token" is empty');
  });
});

describe('an adapter that throws means "cannot tell now", never "signed out"', () => {
  const sessionAsk = (session: string): Request => new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor(session) });
  /** A stand-in provider whose store can be broken for one function at a time. */
  function faulty() {
    const inner = standInProvider();
    const broken = new Set<string>();
    const fail = (name: string): void => {
      if (broken.has(name)) throw new Error('database down for session-good');
    };
    const adapter: SessionAdapter = {
      token: async session => (fail('token'), inner.token(session)),
      refresh: async session => (fail('refresh'), inner.refresh(session)),
      signOut: async session => (fail('signOut'), inner.signOut(session)),
      subject: async () => (fail('subject'), 'ana'),
    };
    return { inner, broken, adapter };
  }

  test('a call and the session ask answer 503, keep the cookie, keep nothing, and work once the fault is gone', async () => {
    const { inner, broken, adapter } = faulty();
    const lines: string[] = [];
    const { gateway: made, api } = gateway({ adapters: { 'stand-in-id': adapter }, log: line => lines.push(line) });
    broken.add('token');
    for (const request of [callRequest('account.me', {}, cookieFor('session-good')), callRequest('cms.members', {}, cookieFor('session-good')), sessionAsk('session-good')]) {
      const response = await made.handle(request);
      expect(response.status).toBe(503);
      expect(response.headers.get('set-cookie')).toBeNull();
    }
    expect(api.sent).toHaveLength(0);
    expect(inner.asked).toEqual([]);
    expect(lines.join('\n')).toContain('token()');
    expect(lines.join('\n')).not.toContain('session-');
    broken.delete('token');
    expect((await made.handle(callRequest('account.me', {}, cookieFor('session-good')))).status).toBe(200);
  });

  test('a refresh that throws ends nothing', async () => {
    const { inner, broken, adapter } = faulty();
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': adapter } }, api);
    broken.add('refresh');
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(inner.asked.filter(item => item.startsWith('signOut'))).toEqual([]);
  });

  test('a fault right after a refresh still sets the renewed cookie', async () => {
    const inner = standInProvider();
    const adapter: SessionAdapter = { ...inner, token: async session => { if (session === 'session-new') throw new Error('down'); return inner.token(session); } };
    const api = standInApi(() => new Response(null, { status: 401 }));
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': adapter } }, api);
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toContain('session-new');
    expect(inner.asked).not.toContain('signOut:session-new');
  });

  test('a subject() that throws is 503, not a new stranger', async () => {
    const { broken, adapter } = faulty();
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': adapter } });
    broken.add('subject');
    const response = await made.handle(sessionAsk('session-good'));
    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  test('a sign-out that fails still clears the cookie, and is logged and told', async () => {
    const { broken, adapter } = faulty();
    const lines: string[] = [];
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': adapter }, log: line => lines.push(line) });
    broken.add('signOut');
    const response = await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-good') }));
    expect(response.status).toBe(502);
    expect(response.headers.get('set-cookie')).toBe(clearSessionCookie());
    expect(await response.json()).toMatchObject({ signedIn: false, ended: false });
    expect(lines.some(line => line.includes('stand-in-id') && line.includes('signOut()'))).toBe(true);
    expect(lines.join('\n')).not.toContain('session-');
  });
});

describe('several copies of the gateway, one adapter store', () => {
  /** Two gateways over one store that rotates: a renewed session is gone, and only `justRenewed` remembers that it was. */
  function copies(remembers: boolean) {
    const live = new Set(['session-old']);
    const renewedOnes = new Set<string>();
    const asked: string[] = [];
    const adapter: SessionAdapter = {
      token: async session => (live.has(session) ? `backend-${session}` : undefined),
      refresh: async session => {
        asked.push(`refresh:${session}`);
        if (!live.delete(session)) return undefined;
        renewedOnes.add(session);
        live.add('session-new');
        return 'session-new';
      },
      signOut: async session => {
        asked.push(`signOut:${session}`);
        // As a provider that rotates does: ending a renewed session ends what it became.
        live.clear();
      },
      ...(remembers ? { justRenewed: async (session: string) => renewedOnes.has(session) } : {}),
    };
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-session-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    const one = (): ReturnType<typeof createGateway> => gateway({ adapters: { 'stand-in-id': adapter } }, api).gateway;
    return { a: one(), b: one(), asked, live };
  }
  const old = (): Request => callRequest('account.me', {}, cookieFor('session-old'));

  test('a late call with the old cookie on another copy is refused without wiping the newer cookie', async () => {
    const { a, b, asked } = copies(false);
    expect((await a.handle(old())).status).toBe(200);
    const late = await b.handle(old());
    expect(late.status).toBe(401);
    expect(late.headers.get('set-cookie')).toBeNull();
    expect(asked).toEqual(['refresh:session-old']);
  });

  test('with justRenewed(), it is told to retry, on a call and on the session ask, and never given the new session', async () => {
    const { a, b, asked } = copies(true);
    expect((await a.handle(old())).status).toBe(200);
    for (const request of [old(), new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('session-old') })]) {
      const late = await b.handle(request);
      expect(late.status).toBe(RETRY_STATUS);
      expect(late.headers.get('set-cookie')).toBeNull();
      expect(await everything(late)).not.toContain('session-new');
    }
    expect(asked).toEqual(['refresh:session-old']);
  });

  test('on the copy that renewed it, too, when the adapter no longer knows the old session', async () => {
    const { a } = copies(false);
    await a.handle(old());
    expect((await a.handle(old())).status).toBe(RETRY_STATUS);
  });

  test('a renewed session shown again and again to another copy is still taken as theft', async () => {
    const { a, b, asked, live } = copies(true);
    await a.handle(old());
    expect((await b.handle(old())).status).toBe(RETRY_STATUS);
    expect((await b.handle(old())).status).toBe(RETRY_STATUS);
    const third = await b.handle(old());
    expect(third.status).toBe(401);
    expect(asked).toContain('signOut:session-old');
    expect(live.size).toBe(0);
  });
});

describe('the renewed cookie is never lost', () => {
  test('a failure at the gateway after a refresh still sets it', async () => {
    const api = standInApi(sent => ((sent.init.headers as Record<string, string>)['authorization'] === 'Bearer backend-token-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' })));
    const log = (line: string): void => {
      if (line.includes('after one refresh')) throw new Error('the log is full');
    };
    const { gateway: made } = gateway({ log }, api);
    const response = await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    expect(response.status).toBe(502);
    expect(response.headers.get('set-cookie')).toContain('session-new');
  });
});

describe('showings that arrive together are all counted', () => {
  test('three at once are theft, and the adapter is asked about the session once', async () => {
    let asks = 0;
    let release: () => void = () => undefined;
    const released = new Promise<void>(done => (release = done));
    const ended: string[] = [];
    const adapter: SessionAdapter = {
      token: async () => undefined,
      refresh: async () => undefined,
      signOut: async session => void ended.push(session),
      justRenewed: async () => {
        asks += 1;
        await released;
        return true;
      },
    };
    const { gateway: made } = gateway({ adapters: { 'stand-in-id': adapter } });
    const showings = [1, 2, 3].map(() => made.handle(callRequest('account.me', {}, cookieFor('session-old'))));
    await Bun.sleep(20);
    release();
    const statuses = (await Promise.all(showings)).map(response => response.status).sort();
    expect(statuses).toEqual([401, RETRY_STATUS, RETRY_STATUS]);
    expect(ended).toEqual(['session-old']);
    expect(asks).toBe(1);
  });
});

describe('a sign-out while a refresh is on its way', () => {
  /** A refresh, and then the second try at the API, each wait to be let go. */
  function racing(options: { renewal?: string | null; failOld?: boolean } = {}) {
    const live = new Set(['session-old']);
    const ended: string[] = [];
    let renew: () => void = () => undefined;
    let answer: (fail?: boolean) => void = () => undefined;
    const adapter: SessionAdapter = {
      token: async session => (live.has(session) ? `token-of-${session}` : undefined),
      refresh: async session => {
        await new Promise<void>(done => (renew = done));
        if (options.renewal === null) return undefined;
        live.delete(session);
        live.add('session-new');
        return 'session-new';
      },
      signOut: async session => {
        ended.push(session);
        if (options.failOld === true && session === 'session-old') throw new Error('down');
        live.delete(session);
      },
    };
    const made = createGateway({
      ...baseOptions(),
      adapters: { 'stand-in-id': adapter },
      fetch: async (_url, init) => {
        if ((init.headers as Record<string, string>)['authorization'] === 'Bearer token-of-session-old') return new Response(null, { status: 401 });
        const fail = await new Promise<boolean | undefined>(done => (answer = done));
        if (fail === true) throw new Error('the API is gone');
        return Response.json({ name: 'Ada' });
      },
    });
    const call = made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    const signOut = (session: string): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor(session) }));
    const until = (): Promise<void> => new Promise(done => setTimeout(done, 20));
    return { live, ended, call, signOut, until, renew: () => renew(), answer: (fail?: boolean) => answer(fail) };
  }

  test('what the refresh makes is ended, and the late answer sets no cookie', async () => {
    const race = racing();
    await race.until();
    const out = race.signOut('session-old');
    await race.until();
    race.renew();
    expect((await out).status).toBe(200);
    const late = await race.call;
    expect(late.status).toBe(401);
    expect(late.headers.get('set-cookie')).toBeNull();
    expect([...race.live]).toEqual([]);
  });

  for (const [what, renewal] of [['gives nothing', null], ['does not land in time', 'never']] as const) {
    test(`a session that could not be ended is told, when the refresh ${what}`, async () => {
      const race = racing({ failOld: true, ...(renewal === null ? { renewal } : {}) });
      await race.until();
      const out = race.signOut('session-old');
      await race.until();
      if (renewal === null) race.renew();
      expect((await out).status).toBe(502);
    });
  }

  test('a failure after the refresh sets no cookie once the session is ended', async () => {
    const race = racing();
    await race.until();
    race.renew();
    await race.until();
    await race.signOut('session-old');
    race.answer(true);
    const late = await race.call;
    expect(late.headers.get('set-cookie')).toBeNull();
    expect(race.ended).toContain('session-new');
  });

  test('a sign-out of the renewed session stops the cookie too', async () => {
    const race = racing();
    await race.until();
    race.renew();
    await race.until();
    await race.signOut('session-new');
    race.answer();
    const late = await race.call;
    expect(late.headers.get('set-cookie')).toBeNull();
    expect([...race.live]).toEqual([]);
  });
});

describe('a sign-out while something is awaited', () => {
  const gate = (): { wait: Promise<void>; open: () => void } => {
    let open: () => void = () => undefined;
    return { wait: new Promise<void>(done => (open = done)), open };
  };
  const until = (): Promise<void> => new Promise(done => setTimeout(done, 20));
  /** One session, one refresh, and a gate at each place something is awaited. */
  function held(at: 'body' | 'token' | 'first' | 'renewedToken' | 'subject') {
    const here = gate();
    const sent: string[] = [];
    let refreshes = 0;
    const slow = (): Response => new Response(new ReadableStream({ start: async controller => (await here.wait, controller.enqueue(new TextEncoder().encode('{"name":"Ada"}')), controller.close()) }), { headers: { 'content-type': 'application/json' } });
    const made = createGateway({
      ...baseOptions(),
      adapters: {
        'stand-in-id': {
          token: async session => {
            if ((at === 'token' && session === 'session-old') || (at === 'renewedToken' && session === 'session-new')) await here.wait;
            return `token-of-${session}`;
          },
          refresh: async () => ((refreshes += 1), 'session-new'),
          signOut: async () => undefined,
          subject: async () => (at === 'subject' && (await here.wait), 'ada'),
        },
      },
      fetch: async (_url, init) => {
        const token = (init.headers as Record<string, string>)['authorization'] ?? '';
        sent.push(token);
        if (at === 'first') await here.wait;
        if (at !== 'token' && token === 'Bearer token-of-session-old') return new Response(null, { status: 401 });
        return at === 'body' ? slow() : Response.json({ name: 'Ada' });
      },
    });
    const signOut = (): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-old') }));
    return { made, sent, signOut, open: here.open, refreshes: () => refreshes };
  }

  async function raced(at: 'body' | 'token' | 'first' | 'renewedToken') {
    const run = held(at);
    const call = run.made.handle(callRequest('account.me', {}, cookieFor('session-old')));
    await until();
    await run.signOut();
    run.open();
    const late = await call;
    expect(late.status).toBe(401);
    expect(late.headers.get('set-cookie')).toBeNull();
    expect(await late.text()).not.toContain('Ada');
    return run;
  }

  test('while the answer\'s body is read, no cookie is set and nothing is given', async () => {
    await raced('body');
  });
  test('while the session is checked, nothing is sent', async () => {
    expect((await raced('token')).sent).toEqual([]);
  });
  test('while the first try is at the API, the session is not renewed', async () => {
    expect((await raced('first')).refreshes()).toBe(0);
  });
  test('while the renewed session is checked, nothing is sent again', async () => {
    expect((await raced('renewedToken')).sent).toEqual(['Bearer token-of-session-old']);
  });
  test('while the subject is asked, the session is not called signed in', async () => {
    const run = held('subject');
    const asked = run.made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor('session-old') }));
    await until();
    await run.signOut();
    run.open();
    expect(await (await asked).json()).toEqual({ signedIn: false });
  });
});

/** Once a sign-out is asked for a session, this copy never honours it, nor any session made from it, again (0075). */
describe('a signed-out session, asked for before, during or after a refresh, a call or a check', () => {
  const until = (ms = 20): Promise<void> => new Promise(done => setTimeout(done, ms));
  type Outcome = 'ends' | 'throws' | 'hangs';
  type Point = 'a call' | 'a check' | 'a refresh';
  type When = 'before' | 'during' | 'after';

  for (const outcome of ['ends', 'throws', 'hangs'] as const satisfies readonly Outcome[]) {
    for (const point of ['a call', 'a check', 'a refresh'] as const satisfies readonly Point[]) {
      for (const when of ['before', 'during', 'after'] as const satisfies readonly When[]) {
        test(`${when} ${point}, when signOut ${outcome}`, async () => {
          let open: () => void = () => undefined;
          const gate = new Promise<void>(done => (open = done));
          let holding = when === 'during';
          const hold = async (): Promise<void> => (holding ? gate : undefined);
          const asked: string[] = [];
          const ended: string[] = [];
          const sent: string[] = [];
          let renews = point === 'a refresh';
          const made = createGateway({
            ...baseOptions(),
            adapters: {
              'stand-in-id': {
                token: async session => {
                  asked.push(`token ${session}`);
                  if (point !== 'a refresh') await hold();
                  return `token-of-${session}`;
                },
                refresh: async session => {
                  asked.push(`refresh ${session}`);
                  await hold();
                  return 'session-new';
                },
                subject: async session => (asked.push(`subject ${session}`), 'ada'),
                justRenewed: async session => (asked.push(`justRenewed ${session}`), false),
                signOut: async session => {
                  ended.push(session);
                  if (outcome === 'throws') throw new Error('down');
                  if (outcome === 'hangs') await new Promise<never>(() => undefined);
                },
              },
            },
            fetch: async (_url, init) => {
              const token = (init.headers as Record<string, string>)['authorization'] ?? '';
              sent.push(token);
              return renews && token === 'Bearer token-of-session-old' ? new Response(null, { status: 401 }) : Response.json({ name: 'Ada' });
            },
          });
          const call = (session: string): Promise<Response> => made.handle(callRequest('account.me', {}, cookieFor(session)));
          const check = (session: string): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/session`, { headers: cookieFor(session) }));
          const signOut = (): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: cookieFor('session-old') }));
          const ask = (): Promise<Response> => (point === 'a check' ? check('session-old') : call('session-old'));

          let out: Promise<Response>;
          let early: Promise<Response> | undefined;
          if (when === 'during') {
            early = ask();
            await until();
            out = signOut();
          } else if (when === 'after') {
            early = ask();
            await early;
            out = signOut();
          } else out = signOut();
          await until();
          // A refresh let go only after the sign-out has given up waiting for it, when its signOut answers.
          if (point === 'a refresh' && when === 'during' && outcome !== 'hangs') await until(1100);
          const before = { asked: asked.length, sent: sent.length };
          holding = false;
          open();

          if (when === 'during') {
            const late = await (early as Promise<Response>);
            const text = await late.text();
            expect(late.headers.get('set-cookie') ?? '').not.toContain('session-new');
            expect(text).not.toContain('Ada');
            expect(text).not.toContain('"signedIn":true');
            expect(sent.length).toBe(before.sent);
          }
          // Whatever a refresh made is ended too, however late.
          const renewed = asked.includes('refresh session-old');
          await until();
          if (renewed) expect(ended).toContain('session-new');
          // Asked about again, neither session gets anything, and no adapter is asked.
          renews = false;
          const count = { asked: asked.length, sent: sent.length };
          for (const session of renewed ? ['session-old', 'session-new'] : ['session-old']) {
            const again = await call(session);
            expect(again.status).not.toBe(200);
            expect(again.headers.get('set-cookie')).toBeNull();
            expect(await (await check(session)).json()).toEqual({ signedIn: false });
          }
          expect({ asked: asked.length, sent: sent.length }).toEqual(count);
          if (outcome !== 'hangs') expect((await out).status).toBe(outcome === 'ends' ? 200 : 502);
        }, 10_000);
      }
    }
  }

});

describe('a signed-out session shown again much later', () => {
  test('is logged once, naming the adapter and never the session, and stays signed out', async () => {
    const lines: string[] = [];
    const { gateway: made } = gateway({ log: line => void lines.push(line) });
    const ask = async (path: string, method: string): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/${path}`, { method, headers: cookieFor('session-old') }));
    const again = (): number => lines.filter(line => line.includes('new session at each sign-in')).length;
    await ask('sign-out', 'POST');
    await ask('session', 'GET');
    expect(again()).toBe(0);
    const realNow = Date.now;
    Date.now = () => realNow() + 11_000;
    try {
      expect(await (await ask('session', 'GET')).json()).toEqual({ signedIn: false });
      await made.handle(callRequest('account.me', {}, cookieFor('session-old')));
      await ask('session', 'GET');
    } finally {
      Date.now = realNow;
    }
    expect(again()).toBe(1);
    const said = lines.find(line => line.includes('new session at each sign-in')) ?? '';
    expect(said).toContain('stand-in-id');
    expect(said).not.toContain('session-old');
  });
});

describe('a path stays under the API address', () => {
  test('a definition made before the check held paths is still not sent outside it', async () => {
    for (const path of ['@other.test/x', '.other.test/x', 'x', '//other.test', '/\\other.test', '/\t/x', '/../x']) {
      const api = standInApi();
      const { gateway: made } = gateway({ contract: { ...contract, calls: { ...calls, 'cms.bad': { purpose: 'One.', backend: { method: 'GET', path, api: 'cms' }, returns: returnsName } } }, settings: { ...SETTINGS, 'cms.url': 'https://cms.example/v1' } }, api);
      const response = await made.handle(callRequest('cms.bad'));
      expect([path, response.status, api.sent.length]).toEqual([path, 400, 0]);
    }
  });
});
