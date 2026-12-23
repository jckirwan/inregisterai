import { describe, expect, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { createGateway } from '../src/index.ts';
import type { GatewayConnector, GatewayContract, GatewayOptions, GatewaySend, SessionAdapter } from '../src/index.ts';

/** A connector on the server (0096): signed-in GraphQL works, and every promise of 0060 holds whatever the connector does. */
const SITE = 'https://site.example';
const apis: Record<string, Api> = {
  shop: { purpose: 'The shop, GraphQL.', base: { $setting: 'shop.url' }, headers: { 'X-Team': { $secret: 'shop.team' } }, session: { source: 'provider', provider: 'id' } },
  cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
  open: { purpose: 'Public.', base: { $setting: 'open.url' } },
};
const returns = { type: 'object' } as const;
const takes = { type: 'object', properties: { id: { type: 'string' } } } as const;
const calls: Record<string, Call> = {
  'shop.orders': { purpose: 'My orders.', backend: { api: 'shop', reads: true }, takes, fixed: { size: 5 }, returns, wait: 100 },
  'shop.pay': { purpose: 'Pays.', backend: { api: 'shop', reads: false }, takes, returns },
  'shop.rest': { purpose: 'A call with a method.', backend: { method: 'GET', path: '/rest/{id}', api: 'shop' }, takes: { ...takes, required: ['id'] }, returns },
  'cms.pages': { purpose: 'Pages.', backend: { api: 'cms', reads: true }, returns },
  'cms.wipe': { purpose: 'Wrong: writes.', backend: { api: 'cms', reads: false }, returns },
};
const contract: GatewayContract = { apis, calls, providers: ['id'] };

const provider = (): SessionAdapter => ({
  token: async session => ({ good: 'example-token-good', old: 'example-token-old', new: 'example-token-new', other: 'example-token-other' })[session],
  refresh: async session => (session === 'old' ? 'new' : undefined),
  signOut: async () => undefined,
});

interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** GraphQL in small: the call's name picks the document, and `errors` with 200 is a refusal. */
const graphql: GatewayConnector = send => async request => {
  const response = await send(request.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ operationName: request.name, variables: request.input }), ...(request.signal === undefined ? {} : { signal: request.signal }) });
  const { data, errors } = (await response.json()) as { data?: unknown; errors?: readonly { extensions: { code: number }; message: string }[] };
  if (errors?.[0] !== undefined) throw Object.assign(new Error(errors[0].message), { status: errors[0].extensions.code });
  return data;
};
const reading: GatewayConnector = send => async request => (await send(`${request.url}?query=pages`)).json();

function start(connectors: Readonly<Record<string, GatewayConnector>> = {}, answer: (sent: Sent) => Response | Promise<Response> = () => Response.json({ data: { orders: 2 } }), more: Partial<GatewayOptions> = {}) {
  const sent: Sent[] = [];
  const logged: string[] = [];
  const made = createGateway({
    contract,
    settings: { 'shop.url': 'https://shop.example/graphql', 'cms.url': 'https://cms.example', 'open.url': 'https://open.example' },
    secrets: { 'cms.token': 'example-site-token', 'shop.team': 'example-team-key' },
    adapters: { id: provider() },
    clientOf: () => 'one',
    singleCopy: true,
    log: line => logged.push(line),
    connectors: { shop: graphql, cms: reading, ...connectors },
    fetch: async (url, init) => {
      const one = { url, method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body === undefined || init.body === null ? '' : await new Response(init.body).text() };
      sent.push(one);
      return answer(one);
    },
    ...more,
  });
  const ask = (name: string, input: unknown = {}, session = 'good'): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/call/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: `__Host-ir-session=${session}` }, body: JSON.stringify({ input }) }));
  const signOut = (session = 'good'): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: { cookie: `__Host-ir-session=${session}` } }));
  return { ask, sent, logged, signOut, made };
}

describe('a call with a connector on the server', () => {
  test('is sent by the connector, and the gateway adds the token and the headers', async () => {
    const { ask, sent } = start();
    const response = await ask('shop.orders', { id: '7' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ orders: 2 });
    expect(sent).toEqual([{ url: 'https://shop.example/graphql', method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer example-token-good', 'x-team': 'example-team-key' }, body: '{"operationName":"shop.orders","variables":{"id":"7","size":5}}' }]);
  });

  test('never shows the connector a token or a secret', async () => {
    let seen = '';
    const { ask } = start({ shop: () => async request => ((seen = JSON.stringify(request)), {}) });
    await ask('shop.orders', { id: '7' });
    expect(seen).toContain('"id":"7"');
    expect(seen).not.toContain('example-');
  });

  test('is made anew for each call, so what a tool keeps is never given to another visitor', async () => {
    const keeping: GatewayConnector = send => {
      let kept: unknown;
      return async request => (kept ??= await (await send(request.url, { method: 'POST' })).json());
    };
    const { ask } = start({ shop: keeping }, ({ headers }) => Response.json({ for: headers['authorization'] === 'Bearer example-token-good' ? 'one' : 'two' }));
    const answers = await Promise.all([ask('shop.orders'), ask('shop.orders', {}, 'other')]);
    expect(await Promise.all(answers.map(one => one.json()))).toEqual([{ for: 'one' }, { for: 'two' }]);
  });

  test('is refreshed once when it is refused with 401, and a second refusal signs out', async () => {
    const refused = Response.json({ errors: [{ message: 'signed out: example-detail', extensions: { code: 401 } }] });
    const renewed = start({}, ({ headers }) => (headers['authorization'] === 'Bearer example-token-new' ? Response.json({ data: { orders: 1 } }) : refused.clone()));
    const good = await renewed.ask('shop.orders', {}, 'old');
    expect(good.status).toBe(200);
    expect(good.headers.get('set-cookie')).toContain('__Host-ir-session=new');
    const never = start({}, () => refused.clone());
    const bad = await never.ask('shop.orders', {}, 'old');
    expect(bad.status).toBe(401);
    expect(await bad.json()).toEqual({ error: 'signed-out' });
    expect(never.sent).toHaveLength(2);
  });

  test("passes on a refusal's status and nothing else of the error", async () => {
    const { ask, logged } = start({}, () => Response.json({ errors: [{ message: 'example-detail', extensions: { code: 403 } }] }));
    const response = await ask('shop.pay');
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain('example-detail');
    const broken = start({ shop: () => () => Promise.reject(new Error('example-detail')) });
    const failed = await broken.ask('shop.pay');
    expect(failed.status).toBe(502);
    expect(`${await failed.text()}${broken.logged.join()}${logged.join()}`).not.toContain('example-detail');
  });

  test.each([200, 302, 399, 600, 404.5, Number.NaN])('a status of %d is not a refusal the page is told', async status => {
    const { ask } = start({ shop: () => () => Promise.reject({ status }) });
    expect((await ask('shop.pay')).status).toBe(502);
  });

  test('ends in time even when the connector does not, and sends nothing after', async () => {
    let late: Promise<unknown> = Promise.resolve();
    const { ask, sent } = start({ shop: send => async () => {
      late = Bun.sleep(150).then(() => send('https://shop.example/graphql')).catch((problem: unknown) => problem);
      return late;
    } });
    expect((await ask('shop.orders')).status).toBe(504);
    expect(String(await late)).toContain('is over');
    expect(sent).toEqual([]);
  });

  test('an answer that cannot be written, or none, is safe', async () => {
    const circle: Record<string, unknown> = {};
    circle['self'] = circle;
    expect((await start({ shop: () => async () => circle }).ask('shop.pay')).status).toBe(502);
    expect(await (await start({ shop: () => async () => undefined }).ask('shop.pay')).json()).toEqual({});
  });
});

describe('what a connector may send', () => {
  const sends = (go: (send: GatewaySend) => Promise<unknown>) => ({ shop: (send: GatewaySend) => async () => (await go(send), {}) });

  test.each(['https://elsewhere.example/graphql', 'https://shop.example/admin', 'https://shop.example/graphql/../admin', 'https://shop.example/graphql/..%2fadmin', 'https://shop.example/graphql/%2e%2e%2Fadmin', 'https://shop.example/graphql/a%5C..%5C..%5Cadmin', 'https://shop.example/graphql/.%2fa', 'https://shop.example/graphql/..;/admin', 'https://shop.example/graphql/..%3B/admin', 'https://shop.example/graphql/%2e%2e;x=1%2fadmin', 'https://shop.example/graphqlx', 'http://shop.example/graphql', 'https://shop.example:444/graphql'])('never to %s', async url => {
    const { ask, sent } = start(sends(send => send(url)));
    expect((await ask('shop.orders')).status).toBe(502);
    expect(sent).toEqual([]);
  });

  test('a slash inside one part of the address is the API\'s own to read', async () => {
    const { ask, sent } = start(sends(send => send('https://shop.example/graphql/a%2Fb..c')));
    expect((await ask('shop.orders')).status).toBe(200);
    expect(sent[0]?.url).toBe('https://shop.example/graphql/a%2Fb..c');
  });

  test('only headers that are allowed, and never over the token', async () => {
    const { ask, sent } = start(sends(send => send(new Request('https://shop.example/graphql', { method: 'POST', body: '{}', headers: { cookie: 'a=1', 'x-forwarded-host': 'elsewhere.example', authorization: 'Bearer mine', accept: 'application/json' } }))));
    expect((await ask('shop.orders')).status).toBe(200);
    expect(Object.keys(sent[0]?.headers ?? {}).sort()).toEqual(['accept', 'authorization', 'x-team', ...('content-type' in (sent[0]?.headers ?? {}) ? ['content-type'] : [])].sort());
    expect(sent[0]?.headers['authorization']).toBe('Bearer example-token-good');
  });

  test("a call with a method is sent with that method only, and one with none by GET or POST", async () => {
    const other = start(sends(send => send('https://shop.example/graphql/rest/1', { method: 'POST' })));
    expect((await other.ask('shop.rest', { id: '1' })).status).toBe(502);
    const removed = start(sends(send => send('https://shop.example/graphql', { method: 'DELETE' })));
    expect((await removed.ask('shop.pay')).status).toBe(502);
    expect([...other.sent, ...removed.sent]).toEqual([]);
  });

  test("the site's own token only reads: GET on the wire, and never for a call that writes", async () => {
    const good = start({}, () => Response.json({ pages: 1 }));
    expect(await (await good.ask('cms.pages')).json()).toEqual({ pages: 1 });
    expect(good.sent[0]).toMatchObject({ method: 'GET', headers: { authorization: 'Bearer example-site-token' } });
    expect((await good.ask('cms.wipe')).status).toBe(403);
    const posting = start({ cms: graphql });
    expect((await posting.ask('cms.pages')).status).toBe(502);
    expect(posting.sent).toEqual([]);
  });
});

describe('a gateway does not start', () => {
  test('with a connector for an API it does not have, or one whose calls do not come to it', () => {
    expect(() => start({ nowhere: graphql })).toThrow('names the API "nowhere"');
    expect(() => start({ constructor: graphql })).toThrow('names the API "constructor"');
    expect(() => start({ open: graphql })).toThrow('has no session source');
  });
  test('without the connector a call needs', () => {
    expect(() => start({}, undefined, { connectors: { shop: graphql } })).toThrow('The call "cms.pages" has no method and path, so it needs a connector for the API "cms"');
  });
  test("as the registry's own with a connector", () => {
    const only = { sources: ['site-token'] as const, methods: ['GET'], https: true as const };
    expect(() => start({}, undefined, { only })).toThrow('takes no connectors');
  });
});

test("the registry's own gateway never makes a call that names only its API", async () => {
  const sent: string[] = [];
  const made = createGateway({ contract, settings: { 'cms.url': 'https://cms.example' }, secrets: { 'cms.token': 'example-site-token' }, only: { sources: ['site-token'], methods: ['GET'], https: true }, fetch: async url => (sent.push(url), Response.json({})) });
  const response = await made.handle(new Request(`${SITE}/ir-gateway/call/cms.pages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }));
  expect(response.status).toBe(403);
  expect(sent).toEqual([]);
});

test('an empty success from an API is an empty answer', async () => {
  const { ask } = start({}, () => new Response(null, { status: 204 }), { contract: { apis, calls: { 'shop.rest': calls['shop.rest'] as Call }, providers: ['id'] }, connectors: {} });
  const response = await ask('shop.rest', { id: '1' });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({});
});

describe('a connector still at work when its visitor signs out', () => {
  /** Sends once, waits to be let on, and sends again. */
  function twice() {
    let first = (): void => undefined;
    let on = (): void => undefined;
    const sentOnce = new Promise<void>(done => (first = done));
    const letOn = new Promise<void>(done => (on = done));
    let second: unknown;
    const connector: GatewayConnector = send => async () => {
      await send('https://shop.example/graphql', { method: 'POST', body: 'first' });
      first();
      await letOn;
      second = await send('https://shop.example/graphql', { method: 'POST', body: 'second' }).then(() => 'sent', (problem: unknown) => String(problem));
      return {};
    };
    return { connector, sentOnce, letOn: () => on(), second: () => second };
  }

  test('sends nothing more, and its answer is given to no one', async () => {
    const work = twice();
    const { ask, sent, signOut } = start({ shop: work.connector });
    const going = ask('shop.pay');
    await work.sentOnce;
    await signOut();
    work.letOn();
    expect((await going).status).toBe(401);
    expect(work.second()).toContain('signed out');
    expect(sent.map(one => one.body)).toEqual(['first']);
  });

  test('the same when the session was renewed by another call meanwhile, and the new one is signed out', async () => {
    const work = twice();
    let asked = 0;
    const { ask, sent, signOut } = start({ shop: send => (asked++ === 0 ? work.connector(send) : graphql(send)) }, ({ body, headers }) => (body === 'first' || headers['authorization'] === 'Bearer example-token-new' ? Response.json({ data: {} }) : Response.json({ errors: [{ message: '', extensions: { code: 401 } }] })));
    const going = ask('shop.pay', {}, 'old');
    await work.sentOnce;
    expect((await ask('shop.orders', {}, 'old')).headers.get('set-cookie')).toContain('=new');
    const before = sent.length;
    await signOut('new');
    work.letOn();
    expect((await going).status).toBe(401);
    expect(work.second()).toContain('signed out');
    expect(sent).toHaveLength(before);
  });

  test('the same when the site says the session was revoked, and not when only another visitor signs out', async () => {
    const revoked = twice();
    const one = start({ shop: revoked.connector });
    const going = one.ask('shop.pay');
    await revoked.sentOnce;
    one.made.forget('good');
    revoked.letOn();
    expect((await going).status).toBe(401);
    expect(one.sent).toHaveLength(1);

    const kept = twice();
    const two = start({ shop: kept.connector });
    const still = two.ask('shop.pay');
    await kept.sentOnce;
    await two.signOut('other');
    kept.letOn();
    expect((await still).status).toBe(200);
    expect(two.sent).toHaveLength(2);
  });

  test('a body still being read when the visitor signs out is not sent', async () => {
    let close = (): void => undefined;
    let reading = (): void => undefined;
    const begun = new Promise<void>(done => (reading = done));
    const body = new ReadableStream({ start(controller) { close = () => { controller.enqueue(new TextEncoder().encode('{}')); controller.close(); }; } });
    const { ask, sent, signOut } = start({ shop: send => async () => { const going = send('https://shop.example/graphql', { method: 'POST', body, duplex: 'half' } as RequestInit); reading(); await going; return {}; } });
    const going = ask('shop.pay');
    await begun;
    await signOut();
    close();
    expect((await going).status).toBe(401);
    expect(sent).toEqual([]);
  });
});
