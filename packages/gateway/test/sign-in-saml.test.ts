import { describe, expect, setSystemTime, test } from 'bun:test';
import { exportsOf } from '../../check/src/session.ts';
import { createBehindProxy } from '../../../recipes/sign-in-saml/behind-proxy.ts';
import { createServiceProvider } from '../../../recipes/sign-in-saml/service-provider.ts';
import type { ServiceProviderOptions } from '../../../recipes/sign-in-saml/service-provider.ts';
import { createSessions, developmentStore, placeOnSite } from '../../../recipes/sign-in-saml/sessions.ts';
import type { Cookies, ForBackend, Store } from '../../../recipes/sign-in-saml/sessions.ts';
import { clearSessionCookie, createGateway, limitCallers, sessionCookie } from '../src/index.ts';
import type { GatewayContract } from '../src/index.ts';
import { ANSWER, Browser, ENTITY, IDP, IDP_LOGOUT, IDP_SIGN_IN, SITE, asQuery, assertion, base64, encrypt, logoutRequest, logoutResponse, makeKeys, readMessage, response, sign } from './saml-identity-provider.ts';
import type { Says } from './saml-identity-provider.ts';

/** The recipe `recipes/sign-in-saml` with the real gateway. The keys are made here, and every token is a stand-in. */
const idpKeys = makeKeys('idp');
const nextKeys = makeKeys('idp-next');
const siteKeys = makeKeys('site');
const strangerKeys = makeKeys('stranger');

const FAILED = `${SITE}/sign-in-failed`;
const OUT = `${SITE}/signed-out`;
const SESSION = '__Host-ir-session';
const returns = { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } as const;
const contractFor = (session: GatewayContract['apis']): GatewayContract => ({
  apis: session ?? {},
  calls: { 'orders.mine': { purpose: 'My orders.', backend: { method: 'GET', path: '/mine', api: 'orders' }, returns } },
  providers: ['single-sign-on'],
  pages: { 'orders-page': { needs: 'signed-in', data: { mine: { call: 'orders.mine' } } } },
});

interface Extra {
  readonly provider?: Partial<ServiceProviderOptions>;
  readonly idp?: Partial<ServiceProviderOptions['identityProvider']>;
  readonly forBackend?: ForBackend;
  readonly store?: Store;
  readonly backend?: (token: string | null) => Response;
}

/** The whole site: the recipe, the gateway and a backend that says what it was sent. */
function site(extra: Extra = {}) {
  const log: string[] = [];
  const sent: (string | null)[] = [];
  const store = extra.store ?? developmentStore();
  const forBackend = extra.forBackend ?? { makeToken: async person => `stand-in-token-for-${person.id}` };
  const sessions = createSessions({ store, forBackend });
  const shared = forBackend === 'shared-session';
  const adapter = shared ? 'visitor' : 'single-sign-on';
  const cookies: Cookies = { set: (session, maxAge) => sessionCookie(session, { adapter, maxAge }), clear: () => clearSessionCookie() };
  const gateway = createGateway({
    contract: contractFor({ orders: { purpose: 'Orders.', base: { $setting: 'orders.url' }, session: shared ? { source: 'visitor-session' } : { source: 'provider', provider: 'single-sign-on' } } }),
    settings: { 'orders.url': 'https://orders.example' },
    ...(shared ? { visitor: sessions.adapter } : { adapters: { 'single-sign-on': sessions.adapter } }),
    clientOf: () => 'test-caller',
    log: line => log.push(line),
    fetch: async (_url, init) => {
      const token = new Headers(init.headers).get('authorization');
      sent.push(token);
      return extra.backend?.(token) ?? Response.json({ name: 'Ada' });
    },
  });
  const signIn = createServiceProvider({
    site: SITE,
    entityId: ENTITY,
    identityProvider: { entityId: IDP, signInUrl: IDP_SIGN_IN, certificates: [idpKeys.certificate], ...extra.idp },
    store,
    sessions,
    cookies,
    failedPage: '/sign-in-failed',
    signedOutPage: '/signed-out',
    onEnd: session => gateway.forget(session),
    log: line => log.push(line),
    ...extra.provider,
  });
  const serve = async (request: Request): Promise<Response> => (gateway.owns(request.url) ? gateway.handle(request) : signIn.owns(request.url) ? signIn.handle(request) : new Response('a page'));
  return { browser: new Browser(serve), serve, log, sent, sessions, store };
}

type Site = ReturnType<typeof site>;

async function begin(browser: Browser, returnTo = '/orders?month=5'): Promise<string> {
  const answer = await browser.send(`/sign-in/start?returnTo=${encodeURIComponent(returnTo)}`);
  expect(answer.status).toBe(303);
  expect(answer.headers.get('location')?.startsWith(`${IDP_SIGN_IN}?`)).toBe(true);
  return readMessage(answer.headers.get('location') ?? '').id;
}

const signedAnswer = (id: string, says: Says = {}, keys = idpKeys): string => response(id, sign(assertion(id, says), 'Assertion', keys));

async function signIn(browser: Browser, says: Says = {}): Promise<Response> {
  const id = await begin(browser);
  return browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id, says)) });
}

const callOrders = (browser: Browser): Promise<Response> => browser.send('/ir-gateway/call/orders.mine', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', from: SITE });
const isSignedIn = async (browser: Browser): Promise<boolean> => ((await (await browser.send('/ir-gateway/session')).json()) as { signedIn: boolean }).signedIn;

/** Refused: shown the failed page, with no session, and with a reason in the log. */
async function expectRefused(one: Site, answer: Response, why: RegExp): Promise<void> {
  expect(answer.status).toBe(303);
  expect(answer.headers.get('location')).toBe(FAILED);
  expect(answer.headers.getSetCookie()).toEqual([]);
  expect(one.browser.cookies.has(SESSION)).toBe(false);
  expect(await isSignedIn(one.browser)).toBe(false);
  expect(one.log.at(-1)).toMatch(why);
}

describe('signing in, with the site as the service provider', () => {
  test('a full sign-in, then a call: the backend gets the token and the browser gets neither it nor the assertion', async () => {
    const one = site();
    const { browser } = one;
    expect((await callOrders(browser)).status).toBe(401);
    const id = await begin(browser);
    const assertionText = sign(assertion(id, { attributes: { affiliation: ['staff'], phone: ['not-asked-for'] } }), 'Assertion', idpKeys);
    const landed = await browser.post('/sign-in/answer', { SAMLResponse: base64(response(id, assertionText)) });
    expect(landed.status).toBe(303);
    expect(landed.headers.get('location')).toBe(`${SITE}/orders?month=5`);
    expect(landed.headers.getSetCookie()).toHaveLength(1);
    expect(landed.headers.getSetCookie()[0]).toMatch(/^__Host-ir-session=single-sign-on~[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=\d+$/);

    const called = await callOrders(browser);
    const session = await browser.send('/ir-gateway/session');
    expect(one.sent).toEqual(['Bearer stand-in-token-for-person-one']);
    let seen = '';
    for (const answer of [landed, called, session]) seen += `${JSON.stringify([...answer.headers])}${await answer.text()}`;
    expect(seen).toContain('{"name":"Ada"}');
    expect(seen).toContain('"signedIn":true');
    for (const kept of ['stand-in-token', 'person-one', 'Assertion', base64(assertionText).slice(0, 40), 'staff']) expect(seen).not.toContain(kept);
    expect(one.log.join('\n')).not.toContain('person-one');
  });

  test('the answer is a POST from another site: the session cookie is not sent with it, and the one that marks the browser is', async () => {
    const one = site();
    await begin(one.browser);
    expect(one.browser.cookies.get('__Host-saml-asked')?.sameSite).toBe('None');
    expect([...one.browser.cookies.keys()]).toEqual(['__Host-saml-asked']);
  });

  test('two tabs may each begin, and both answers are taken', async () => {
    const { browser } = site();
    const [first, second] = [await begin(browser, '/one'), await begin(browser, '/two')];
    expect((await browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(second)) })).headers.get('location')).toBe(`${SITE}/two`);
    expect((await browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(first)) })).headers.get('location')).toBe(`${SITE}/one`);
  });

  test('only the attributes asked for are kept, and the backend token may use them', async () => {
    let given: unknown;
    const one = site({ provider: { keepAttributes: ['affiliation', 'group'] }, forBackend: { makeToken: async person => ((given = person.attributes), 'stand-in') } });
    await signIn(one.browser, { attributes: { affiliation: ['staff', 'member'], phone: ['no'] } });
    await callOrders(one.browser);
    expect(given).toEqual({ affiliation: ['staff', 'member'], group: [] });
  });

  test('an encrypted assertion is read with the site key, and its signature still counts', async () => {
    const one = site({ provider: { decryption: { privateKey: siteKeys.privateKey, certificate: siteKeys.certificate } } });
    const id = await begin(one.browser);
    const good = sign(response(id, await encrypt(sign(assertion(id), 'Assertion', idpKeys), siteKeys.certificate)), 'Response', idpKeys);
    expect((await one.browser.post('/sign-in/answer', { SAMLResponse: base64(good) })).headers.get('location')).toBe(`${SITE}/orders?month=5`);
    const two = site({ provider: { decryption: { privateKey: siteKeys.privateKey, certificate: siteKeys.certificate } } });
    const other = await begin(two.browser);
    const unsigned = sign(response(other, await encrypt(assertion(other), siteKeys.certificate)), 'Response', idpKeys);
    await expectRefused(two, await two.browser.post('/sign-in/answer', { SAMLResponse: base64(unsigned) }), /signature/i);
  });

  test('while the identity provider changes its certificate both are taken, and the old one is not once it is taken out', async () => {
    const both = site({ idp: { certificates: [idpKeys.certificate, nextKeys.certificate] } });
    for (const keys of [idpKeys, nextKeys]) {
      const id = await begin(both.browser);
      expect((await both.browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id, {}, keys)) })).headers.get('location')).toBe(`${SITE}/orders?month=5`);
    }
    const after = site({ idp: { certificates: [nextKeys.certificate] } });
    const id = await begin(after.browser);
    await expectRefused(after, await after.browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id)) }), /signature/i);
  });

  test('the metadata names the site, its address, both of its certificates and that assertions must be signed', async () => {
    const { browser } = site({ provider: { signing: { privateKey: siteKeys.privateKey, certificates: [siteKeys.certificate, nextKeys.certificate] } } });
    const text = await (await browser.send('/sign-in/metadata')).text();
    for (const part of [`entityID="${ENTITY}"`, ANSWER, 'WantAssertionsSigned="true"', 'AuthnRequestsSigned="true"']) expect(text).toContain(part);
    for (const keys of [siteKeys, nextKeys]) expect(text).toContain(keys.certificate.replace(/-----[^-]+-----|\s/g, ''));
    expect(text).not.toContain('PRIVATE');
  });

  test('requests are signed when a key is given', async () => {
    const { browser } = site({ provider: { signing: { privateKey: siteKeys.privateKey, certificates: [siteKeys.certificate] } } });
    expect(readMessage((await browser.send('/sign-in/start')).headers.get('location') ?? '', siteKeys).signed).toBe(true);
  });
});

describe('answers that are refused', () => {
  const refuse = (what: string, make: (id: string) => string, why: RegExp, extra: Extra = {}): void =>
    test(what, async () => {
      const one = site(extra);
      const id = await begin(one.browser);
      await expectRefused(one, await one.browser.post('/sign-in/answer', { SAMLResponse: base64(make(id)) }), why);
      expect(one.sent).toEqual([]);
    });

  refuse('one that is not signed', id => response(id, assertion(id)), /signature/i);
  refuse('one signed by a stranger', id => signedAnswer(id, {}, strangerKeys), /signature/i);
  refuse('one changed after it was signed', id => signedAnswer(id).replace('person-one', 'person-two'), /signature/i);
  refuse('one where only the whole answer is signed, and not the assertion', id => sign(response(id, assertion(id)), 'Response', idpKeys), /signature/i);
  refuse('one where only the assertion is signed, when the whole answer must be too', id => signedAnswer(id), /signature/i, { provider: { requireSignedAnswer: true } });
  refuse('one wrapped: a made-up assertion in front, the signed one kept beside it', id => response(id, `${assertion(id, { nameId: 'someone-else' })}${sign(assertion(id), 'Assertion', idpKeys)}`), /multiple assertions/);
  refuse('one wrapped: the signed assertion hidden inside a made-up one', id => {
    const signed = sign(assertion(id), 'Assertion', idpKeys);
    return response(id, assertion(id, { nameId: 'someone-else' }).replace('</saml:Assertion>', `<saml:Advice>${signed}</saml:Advice></saml:Assertion>`));
  }, /signature/i);
  refuse('one wrapped: the signature of the real assertion moved into a made-up one', id => {
    const signed = sign(assertion(id), 'Assertion', idpKeys);
    const signature = /<Signature[\s\S]+<\/Signature>/.exec(signed)?.[0] ?? '';
    if (signature === '') throw new Error('no signature to move');
    const forged = assertion(id, { nameId: 'someone-else' }).replace('</saml:Issuer>', `</saml:Issuer>${signature.replace('</Signature>', `<Object>${signed.replace(signature, '')}</Object></Signature>`)}`);
    return response(id, forged);
  }, /signature|reference/i);
  refuse('one that ran out', id => signedAnswer(id, { issued: -180_000, until: -60_000 }), /expired|confirmation/i);
  refuse('one issued long ago, whatever it says of itself', id => signedAnswer(id, { issued: -20 * 60_000, until: 60 * 60_000 }), /old|expired|confirmation/i);
  refuse('one not valid yet', id => signedAnswer(id, { issued: 10 * 60_000, until: 20 * 60_000 }), /not yet valid/);
  refuse('one for another audience', id => signedAnswer(id, { audience: 'https://other.example/entity' }), /audience/i);
  refuse('one for no audience', id => signedAnswer(id, { audience: null }), /audience/i);
  refuse('one addressed to another site', id => signedAnswer(id, { recipient: 'https://other.example/sign-in/answer' }), /not addressed to this site/);
  refuse('one from another identity provider', id => signedAnswer(id, { issuer: 'https://other.example/entity' }), /issuer/i);
  refuse('one nobody asked for', () => response(null, sign(assertion('', { inResponseTo: null }), 'Assertion', idpKeys)), /InResponseTo/);
  refuse('one for a request this site never made', () => signedAnswer('_made-up'), /InResponseTo/);
  refuse('one nobody asked for, posted with a real request id round it', id => response(id, sign(assertion(id, { inResponseTo: null }), 'Assertion', idpKeys)), /InResponseTo/);
  refuse('one whose id is an email', id => signedAnswer(id, { nameId: 'ada@example.edu', format: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress' }), /no persistent id/);
  refuse('one whose id is new each time', id => signedAnswer(id, { format: 'urn:oasis:names:tc:SAML:2.0:nameid-format:transient' }), /no persistent id/);
  refuse('one whose session is already over', id => signedAnswer(id, { sessionEnds: -1000 }), /already over/);
  refuse('text that is no answer at all', () => 'hello', /./);

  test('the same answer a second time, from the same browser or another', async () => {
    const one = site();
    const id = await begin(one.browser);
    const fields = { SAMLResponse: base64(signedAnswer(id)) };
    const both = await Promise.all([one.browser.post('/sign-in/answer', fields), one.browser.post('/sign-in/answer', fields)]);
    expect(both.map(answer => answer.headers.get('location')).sort()).toEqual([`${SITE}/orders?month=5`, FAILED].sort());
    expect((await one.browser.post('/sign-in/answer', fields)).headers.get('location')).toBe(FAILED);
  });

  test('a good answer someone else got, posted from this browser: nobody is signed in as them', async () => {
    const one = site();
    const theirs = await begin(new Browser(one.serve));
    await begin(one.browser);
    await expectRefused(one, await one.browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(theirs)) }), /another browser/);
  });

  test('two answers in one form, a body that is no form, and one too large', async () => {
    const one = site();
    const id = await begin(one.browser);
    const good = encodeURIComponent(base64(signedAnswer(id)));
    const form = { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, from: 'https://idp.example' };
    await expectRefused(one, await one.browser.send('/sign-in/answer', { ...form, body: `SAMLResponse=${good}&SAMLResponse=${good}` }), /more than one/);
    await expectRefused(one, await one.browser.send('/sign-in/answer', { ...form, headers: { 'content-type': 'application/json' }, body: '{}' }), /not a form/);
    await expectRefused(one, await one.browser.send('/sign-in/answer', { ...form, body: `SAMLResponse=${'A'.repeat(600 * 1024)}` }), /too large/);
  });
});

describe('a message costs little to refuse', () => {
  const decryption = { privateKey: siteKeys.privateKey, certificate: siteKeys.certificate };
  const timed = async (go: () => Promise<Response>): Promise<{ readonly answer: Response; readonly took: number }> => {
    const began = performance.now();
    const answer = await go();
    return { answer, took: performance.now() - began };
  };
  const many = (id: string, count: number): string => response(id, '<b/>'.repeat(count));
  /** The most a stranger may send: a signature to work through, and as much round it as the limits allow. */
  const forged = (uri: string): string => `<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo><CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/><SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><Reference URI="#${uri}"><Transforms><Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/><Transform Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/></Transforms><DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><DigestValue>AA==</DigestValue></Reference></SignedInfo><SignatureValue>AAAA</SignatureValue></Signature>`;

  test('one with too many parts is refused before it is read, and does not use up the request', async () => {
    const one = site();
    const id = await begin(one.browser);
    const { answer, took } = await timed(() => one.browser.post('/sign-in/answer', { SAMLResponse: base64(many(id, 12_000)) }));
    await expectRefused(one, answer, /too many parts/);
    expect(took).toBeLessThan(500);
    expect((await one.browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id)) })).headers.get('location')).toBe(`${SITE}/orders?month=5`);
  });

  test('the most that is let through is refused in under a second', async () => {
    const one = site({ idp: { certificates: [idpKeys.certificate, nextKeys.certificate] } });
    const id = await begin(one.browser);
    const parts = 1900;
    const names = (count: number, of: (index: number) => string): string => Array.from({ length: count }, (_, index) => of(index)).join('');
    const attributes = names(5, index => ` a${index}=""`);
    for (const inside of [`<b${attributes}/>`.repeat(parts), `<b>${'x'.repeat(20)}`.repeat(parts / 2) + '</b>'.repeat(parts / 2), names(3000, index => ` xmlns:n${index}="u"`).replace(/^/, '<b') + '>' + '<b xmlns:z="u"/>'.repeat(parts - 2) + '</b>']) {
      const xml = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" ID="x" InResponseTo="${id}">${forged('x')}<saml:Assertion xmlns:saml="u" ID="y">${forged('y')}${inside}</saml:Assertion></samlp:Response>`;
      const { answer, took } = await timed(() => one.browser.post('/sign-in/answer', { SAMLResponse: base64(xml) }));
      await expectRefused(one, answer, /signature/i);
      expect(took).toBeLessThan(1000);
    }
  });

  test('a large real answer is taken: sixty attributes and three hundred groups, in the open and encrypted', async () => {
    const attributes = { ...Object.fromEntries(Array.from({ length: 60 }, (_, index) => [`urn:oid:1.3.6.1.4.1.5923.1.1.1.${index}`, [`value ${index}`]])), member: Array.from({ length: 300 }, (_, index) => `urn:mace:example.edu:groups:department-${index}:members-of-a-long-name`) };
    const one = site({ provider: { decryption } });
    for (const wrap of [async (xml: string) => xml, (xml: string) => encrypt(xml, siteKeys.certificate)]) {
      const id = await begin(one.browser);
      const whole = sign(response(id, await wrap(sign(assertion(id, { attributes }), 'Assertion', idpKeys))), 'Response', idpKeys);
      expect((await one.browser.post('/sign-in/answer', { SAMLResponse: base64(whole) })).headers.get('location')).toBe(`${SITE}/orders?month=5`);
    }
  });

  test('with a decryption key, nothing is decrypted that the identity provider did not sign', async () => {
    const one = site({ provider: { decryption } });
    const id = await begin(one.browser);
    const hidden = await encrypt(many(id, 14_000).replaceAll('samlp:Response', 'saml:Assertion'), siteKeys.certificate);
    const { answer, took } = await timed(() => one.browser.post('/sign-in/answer', { SAMLResponse: base64(response(id, hidden)) }));
    await expectRefused(one, answer, /Invalid document signature/);
    expect(took).toBeLessThan(500);
    expect(() => site({ provider: { decryption, requireSignedAnswer: false } })).toThrow('requireSignedAnswer');
  });

  test('a logout message is held to the same, by either way in, and to a size once it is unpacked', async () => {
    const one = site({ idp: { logoutUrl: IDP_LOGOUT }, provider: { signing: { privateKey: siteKeys.privateKey, certificates: [siteKeys.certificate] } } });
    const flat = `<samlp:LogoutRequest xmlns:samlp="p" ID="x">${'<b/>'.repeat(12_000)}</samlp:LogoutRequest>`;
    const wide = `<samlp:LogoutRequest xmlns:samlp="p" ID="x">${'x'.repeat(8_000_000)}</samlp:LogoutRequest>`;
    for (const name of ['SAMLRequest', 'SAMLResponse'] as const) {
      const posted = await timed(() => one.browser.post('/sign-in/logout', { [name]: base64(flat) }));
      expect(posted.took).toBeLessThan(500);
      expect(one.log.at(-1)).toMatch(/too many parts/);
      for (const [xml, why] of [[flat, /too many parts/], [wide, /too large/]] as const) {
        const got = await timed(() => one.browser.send(`/sign-in/logout?${asQuery(name, xml, strangerKeys)}`));
        expect(got.took).toBeLessThan(500);
        expect(one.log.at(-1)).toMatch(why);
      }
    }
    const good = asQuery('SAMLRequest', logoutRequest('person-one', idpKeys), idpKeys);
    for (const query of [`${good}&SAMLRequest=AAAA`, good.replace('SAMLRequest=', 'SAMLRequest=%zz'), 'SAMLRequest=not%20packed', 'x=1']) expect((await one.browser.send(`/sign-in/logout?${query}`)).headers.get('location')?.startsWith(IDP_LOGOUT) ?? false).toBe(false);
    expect((await one.browser.send(`/sign-in/logout?${good}`)).status).toBe(303);
  });
});

describe('a new sign-in in the same browser', () => {
  const sessionIn = (browser: Browser): string => browser.cookies.get(SESSION)?.value.split(/~|%7E/i).at(-1) ?? '';

  test('ends the session that was there, and the gateway is told', async () => {
    const ended: string[] = [];
    const one = site({ provider: { onEnd: session => void ended.push(session) } });
    await signIn(one.browser);
    const first = sessionIn(one.browser);
    await signIn(one.browser, { nameId: 'person-two' });
    expect(await one.sessions.read(first)).toBeUndefined();
    expect(ended).toEqual([first]);
    expect(await one.sessions.read(sessionIn(one.browser))).toMatchObject({ id: 'person-two' });
  });

  test('ends the one before it when two were begun at once, and leaves other browsers alone', async () => {
    const one = site();
    const other = new Browser(one.serve);
    await signIn(other);
    const ids = [await begin(one.browser), await begin(one.browser)];
    const made: string[] = [];
    for (const id of ids) {
      await one.browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id)) });
      made.push(sessionIn(one.browser));
    }
    expect(await one.sessions.read(made[0] ?? '')).toBeUndefined();
    expect(await one.sessions.read(made[1] ?? '')).toBeDefined();
    expect(await isSignedIn(other)).toBe(true);
  });

  test('a session that waits to be ended is not readable in the store', async () => {
    const inner = developmentStore();
    const values: string[] = [];
    const one = site({ store: { ...inner, set: async (key, value, until) => (values.push(key, value), inner.set(key, value, until)) } });
    await signIn(one.browser);
    const first = sessionIn(one.browser);
    await signIn(one.browser);
    expect(first).toHaveLength(64);
    expect(values.join()).not.toContain(first);
  });

  test('is kept when the old one cannot be ended, and that is logged', async () => {
    const one = site({ provider: { onEnd: () => { throw new Error('down'); } } });
    await signIn(one.browser);
    expect((await signIn(one.browser, { nameId: 'person-two' })).headers.get('location')).toBe(`${SITE}/orders?month=5`);
    expect(await one.sessions.read(sessionIn(one.browser))).toMatchObject({ id: 'person-two' });
    expect(one.log.at(-1)).toContain('could not be ended');
  });
});

test('a caller over the limit is refused on every address of the sign-in', async () => {
  const one = site({ provider: { over: request => request.headers.get('x-test') === 'over' } });
  for (const [method, path] of [['GET', 'start'], ['POST', 'answer'], ['GET', 'metadata'], ['POST', 'logout'], ['POST', 'sign-out']] as const) {
    const answer = await one.browser.send(`/sign-in/${path}`, { method, headers: { 'x-test': 'over' } });
    expect(answer.status).toBe(429);
    expect(answer.headers.get('retry-after')).toBe('30');
  }
  expect((await one.browser.send('/sign-in/start')).status).toBe(303);
});

test('limitCallers counts each caller apart, and a home as one', () => {
  const over = limitCallers(request => request.headers.get('x-test') ?? '', 2);
  const from = (address: string): boolean => over(new Request(SITE, { headers: { 'x-test': address } }));
  expect([from('192.0.2.1'), from('192.0.2.1'), from('192.0.2.1'), from('192.0.2.2')]).toEqual([false, false, true, false]);
  expect([from('2001:db8::1'), from('2001:db8::2'), from('2001:db8::3')]).toEqual([false, false, true]);
});

describe('where a person goes next stays on the site', () => {
  test('another site is never the place, however it is written', () => {
    for (const wanted of ['https://evil.example/', '//evil.example', '/\\evil.example', '/\t/evil.example', '\\\\evil.example', 'javascript:alert(1)', ' /x', 'x', '', null]) expect(placeOnSite(SITE, wanted)).toBeUndefined();
    // Read as a path alone, this one is another site. As a whole address it is not.
    expect(placeOnSite(SITE, '/.//evil.example')).toBe(`${SITE}//evil.example`);
    expect(placeOnSite(SITE, '/orders?a=1#b')).toBe(`${SITE}/orders?a=1#b`);
  });

  test('neither the start of a sign-in nor a RelayState posted with the answer can send someone away', async () => {
    const { browser } = site();
    const id = await begin(browser, 'https://evil.example/');
    const landed = await browser.post('/sign-in/answer', { SAMLResponse: base64(signedAnswer(id)), RelayState: 'https://evil.example/' });
    expect(landed.headers.get('location')).toBe(`${SITE}/`);
  });
});

describe('the session', () => {
  test('a refused token cannot be renewed: the visitor is signed out and the page can show its sign-in step', async () => {
    const one = site({ backend: () => new Response(null, { status: 401 }) });
    await signIn(one.browser);
    const answer = await callOrders(one.browser);
    expect(answer.status).toBe(401);
    expect(await answer.json()).toEqual({ error: 'signed-out' });
    expect(one.browser.cookies.has(SESSION)).toBe(false);
  });

  test('the subject is the same for one person at each sign-in, and another for someone else', async () => {
    const one = site();
    const subjects: string[] = [];
    for (const nameId of ['person-one', 'person-one', 'person-two']) {
      await signIn(one.browser, { nameId });
      subjects.push(((await (await one.browser.send('/ir-gateway/session')).json()) as { subject: string }).subject);
    }
    expect(subjects[0]).toBe(subjects[1] as string);
    expect(subjects[2]).not.toBe(subjects[0] as string);
    expect(subjects.join()).not.toContain('person');
  });

  test('it ends when the identity provider says it must', async () => {
    const one = site();
    const landed = await signIn(one.browser, { sessionEnds: 60_000 });
    expect(Number(/Max-Age=(\d+)/.exec(landed.headers.getSetCookie()[0] ?? '')?.[1])).toBeLessThanOrEqual(60);
    expect(await isSignedIn(one.browser)).toBe(true);
    try {
      setSystemTime(new Date(Date.now() + 61_000));
      expect(await isSignedIn(one.browser)).toBe(false);
    } finally {
      setSystemTime();
    }
  });

  test('the store holds no working session, and a store that cannot answer signs nobody out', async () => {
    const inner = developmentStore();
    const keys: string[] = [];
    let down = false;
    const store: Store = { ...inner, get: async key => { if (down) throw new Error('down'); return inner.get(key); }, set: async (key, value, until) => { keys.push(key); return inner.set(key, value, until); } };
    const one = site({ store });
    await signIn(one.browser);
    const session = one.browser.cookies.get(SESSION)?.value.split(/~|%7E/i).at(-1) ?? '';
    expect(session).toMatch(/^[0-9a-f]{64}$/);
    expect(keys.join()).not.toContain(session);
    down = true;
    expect((await one.browser.send('/ir-gateway/session')).status).toBe(503);
    down = false;
    expect(await isSignedIn(one.browser)).toBe(true);
  });

  test('a backend that shares the session is sent it, and can look it up', async () => {
    const one = site({ forBackend: 'shared-session' });
    await signIn(one.browser);
    expect((await callOrders(one.browser)).status).toBe(200);
    expect(await one.sessions.read((one.sent[0] ?? '').replace('Bearer ', ''))).toMatchObject({ id: 'person-one', issuer: IDP });
  });

  test('the development store does not start in production, and the adapter has the fixed shape', () => {
    const was = process.env['NODE_ENV'];
    try {
      process.env['NODE_ENV'] = 'production';
      expect(() => developmentStore()).toThrow('development only');
    } finally {
      if (was === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = was;
    }
    const code = 'import { sessions } from "../sign-in.ts";\nexport const token = sessions.adapter.token;\nexport const refresh = sessions.adapter.refresh;\nexport const signOut = sessions.adapter.signOut;\nexport const subject = sessions.adapter.subject;\n';
    expect(exportsOf(code).sort()).toEqual(Object.keys(createSessions({ store: developmentStore(), forBackend: 'shared-session' }).adapter).sort());
  });
});

describe('signing out', () => {
  const single: Extra = { idp: { logoutUrl: IDP_LOGOUT }, provider: { signing: { privateKey: siteKeys.privateKey, certificates: [siteKeys.certificate] } } };
  const press = (browser: Browser, from = SITE): Promise<Response> => browser.post('/sign-in/sign-out', {}, from);

  test('the gateway signs out here, and a copied cookie is worth nothing after', async () => {
    const one = site();
    await signIn(one.browser);
    const copied = new Map(one.browser.cookies);
    expect((await one.browser.send('/ir-gateway/sign-out', { method: 'POST', from: SITE })).status).toBe(200);
    expect(one.browser.cookies.has(SESSION)).toBe(false);
    for (const [name, cookie] of copied) one.browser.cookies.set(name, cookie);
    expect(await isSignedIn(one.browser)).toBe(false);
    expect((await callOrders(one.browser)).status).toBe(401);
  });

  test('with no single logout, the recipe signs out here only, at once, and never for another site', async () => {
    const one = site();
    await signIn(one.browser);
    expect(await isSignedIn(one.browser)).toBe(true);
    const cookie = one.browser.cookies.get(SESSION);
    expect((await press(one.browser, 'https://evil.example')).status).toBe(403);
    expect(await isSignedIn(one.browser)).toBe(true);
    expect((await press(one.browser)).headers.get('location')).toBe(OUT);
    if (cookie !== undefined) one.browser.cookies.set(SESSION, cookie);
    expect(await isSignedIn(one.browser)).toBe(false);
  });

  test('with single logout, a signed request goes to the identity provider and its answer ends on the signed-out page', async () => {
    const one = site(single);
    await signIn(one.browser);
    const left = await press(one.browser);
    const message = readMessage(left.headers.get('location') ?? '', siteKeys);
    expect(left.headers.get('location')?.startsWith(`${IDP_LOGOUT}?`)).toBe(true);
    expect(message.signed).toBe(true);
    expect(message.xml).toContain('person-one');
    expect(await isSignedIn(one.browser)).toBe(false);
    const before = one.log.length;
    expect((await one.browser.post('/sign-in/logout', { SAMLResponse: base64(logoutResponse(message.id, idpKeys)) })).headers.get('location')).toBe(OUT);
    expect(one.log).toHaveLength(before);
    await one.browser.post('/sign-in/logout', { SAMLResponse: base64(logoutResponse(message.id, strangerKeys)) });
    expect(one.log.at(-1)).toContain('did not confirm');
  });

  test('a logout the identity provider begins ends every session of that person here, once, and only when it is signed', async () => {
    const one = site(single);
    const phone = new Browser(one.serve);
    const other = new Browser(one.serve);
    await signIn(one.browser);
    await signIn(phone);
    await signIn(other, { nameId: 'person-two' });
    expect((await one.browser.post('/sign-in/logout', { SAMLRequest: base64(logoutRequest('person-one', strangerKeys)) })).status).toBe(400);
    expect(await isSignedIn(one.browser)).toBe(true);
    const unsigned = new URLSearchParams({ SAMLRequest: base64(logoutRequest('person-one', idpKeys)) }).toString();
    expect((await one.browser.send(`/sign-in/logout?${unsigned}`)).status).toBe(400);

    const asked = base64(logoutRequest('person-one', idpKeys));
    const answered = await one.browser.post('/sign-in/logout', { SAMLRequest: asked });
    expect(answered.status).toBe(303);
    expect(readMessage(answered.headers.get('location') ?? '', siteKeys)).toMatchObject({ signed: true });
    try {
      // The gateway keeps an adapter's answer for up to two seconds.
      setSystemTime(new Date(Date.now() + 2100));
      expect(await isSignedIn(one.browser)).toBe(false);
      expect(await isSignedIn(phone)).toBe(false);
      expect(await isSignedIn(other)).toBe(true);
      await signIn(one.browser);
      expect((await one.browser.post('/sign-in/logout', { SAMLRequest: asked })).status).toBe(400);
      expect(await isSignedIn(one.browser)).toBe(true);
    } finally {
      setSystemTime();
    }
  });

  test('a logout request in an address is taken when its query is signed, and what they sent with it goes back', async () => {
    const one = site(single);
    await signIn(one.browser);
    expect((await one.browser.send(`/sign-in/logout?${asQuery('SAMLRequest', logoutRequest('person-one', idpKeys), strangerKeys)}`)).status).toBe(400);
    const answered = await one.browser.send(`/sign-in/logout?${asQuery('SAMLRequest', logoutRequest('person-one', idpKeys), idpKeys)}`);
    expect(new URL(answered.headers.get('location') ?? '').searchParams.get('RelayState')).toBe('theirs');
    const signedIn = one.sessions.read(one.browser.cookies.get(SESSION)?.value.split(/~|%7E/i).at(-1) ?? '');
    expect(await signedIn).toBeUndefined();
  });

  test('a start that cannot be safe does not start', () => {
    expect(() => site({ idp: { logoutUrl: IDP_LOGOUT } })).toThrow('Single logout needs "signing"');
    expect(() => site({ provider: { idAttribute: 'urn:oid:0.9.2342.19200300.100.1.3' } })).toThrow('given to someone else');
    expect(() => site({ provider: { clockSkewSeconds: 600 } })).toThrow('0 to 120');
    expect(() => site({ provider: { failedPage: '//evil.example' } })).toThrow('failedPage');
    expect(() => site({ provider: { site: 'http://site.example' } })).toThrow('https');
    expect(() => site({ idp: { certificates: [] } })).toThrow('certificate');
  });
});

describe('behind a web server that is the service provider', () => {
  const secret = 'example-secret-example-secret-example-secret';
  const next = 'example-secret-next-example-secret-next';
  function behind(proxySecrets: readonly string[] = [secret], more: Partial<Parameters<typeof createBehindProxy>[0]> = {}) {
    const log: string[] = [];
    const sessions = createSessions({ store: developmentStore(), forBackend: { makeToken: async person => `stand-in-token-for-${person.id}-${person.attributes['affiliation']?.join('+') ?? ''}` } });
    const sent: (string | null)[] = [];
    const gateway = createGateway({
      contract: contractFor({ orders: { purpose: 'Orders.', base: { $setting: 'orders.url' }, session: { source: 'provider', provider: 'single-sign-on' } } }),
      settings: { 'orders.url': 'https://orders.example' },
      adapters: { 'single-sign-on': sessions.adapter },
      clientOf: () => 'test-caller',
      fetch: async (_url, init) => (sent.push(new Headers(init.headers).get('authorization')), Response.json({ name: 'Ada' })),
    });
    const proxy = createBehindProxy({ site: SITE, issuer: IDP, proxySecrets, attributeHeaders: { affiliation: 'x-sign-in-affiliation' }, sessions, cookies: { set: (session, maxAge) => sessionCookie(session, { adapter: 'single-sign-on', maxAge }), clear: () => clearSessionCookie() }, failedPage: '/sign-in-failed', log: line => log.push(line), ...more });
    const browser = new Browser(async request => (gateway.owns(request.url) ? gateway.handle(request) : proxy.owns(request.url) ? proxy.handle(request) : new Response('a page')));
    return { browser, log, sent, sessions };
  }
  const from = (headers: Record<string, string>): RequestInit => ({ headers });

  test('a request the proxy vouches for signs in, and a call goes with a token', async () => {
    const one = behind([next, secret]);
    const landed = await one.browser.send('/sign-in/proxy?returnTo=/orders', from({ 'x-sign-in-proof': secret, 'x-sign-in-id': 'abc@example.edu', 'x-sign-in-affiliation': 'staff;member' }));
    expect(landed.headers.get('location')).toBe(`${SITE}/orders`);
    expect((await callOrders(one.browser)).status).toBe(200);
    expect(one.sent).toEqual(['Bearer stand-in-token-for-abc@example.edu-staff+member']);
  });

  test('a new sign-in ends the session this browser had, is kept when that fails, and a caller over the limit is refused', async () => {
    const ended: string[] = [];
    const one = behind([secret], { onEnd: session => { ended.push(session); throw new Error('down'); }, over: request => request.headers.has('x-test-over') });
    const headers = { 'x-sign-in-proof': secret, 'x-sign-in-id': 'person-one' };
    await one.browser.send('/sign-in/proxy', from(headers));
    const first = one.browser.cookies.get(SESSION)?.value.split(/~|%7E/i).at(-1) ?? '';
    await one.browser.send('/sign-in/proxy', from({ ...headers, 'x-sign-in-id': 'person-two' }));
    expect(await one.sessions.read(first)).toBeUndefined();
    expect(ended).toEqual([first]);
    expect(await isSignedIn(one.browser)).toBe(true);
    expect((await one.browser.send('/sign-in/proxy', from({ ...headers, 'x-test-over': '1' }))).status).toBe(429);
  });

  test('headers a visitor sends are refused, there and on every other address', async () => {
    const one = behind();
    for (const proof of [{}, { 'x-sign-in-proof': '' }, { 'x-sign-in-proof': 'a guess' }, { 'x-sign-in-proof': `${secret}x` }] as Record<string, string>[]) {
      const answer = await one.browser.send('/sign-in/proxy', from({ ...proof, 'x-sign-in-id': 'someone-else' }));
      expect(answer.headers.get('location')).toBe(FAILED);
      expect(answer.headers.getSetCookie()).toEqual([]);
      expect(one.log.at(-1)).toContain('did not prove');
    }
    const spoofed = await one.browser.send('/ir-gateway/call/orders.mine', { method: 'POST', headers: { 'content-type': 'application/json', 'x-sign-in-id': 'someone-else', 'x-sign-in-proof': secret }, body: '{}' });
    expect(spoofed.status).toBe(401);
    expect(one.log.join()).not.toContain(secret);
  });

  test('an id that is missing, is Apache\'s word for nothing, or came twice is nobody', async () => {
    const one = behind();
    for (const id of ['', '(null)', 'someone-else, person-one', 'a;b']) {
      expect((await one.browser.send('/sign-in/proxy', from({ 'x-sign-in-proof': secret, 'x-sign-in-id': id }))).headers.get('location')).toBe(FAILED);
    }
    expect(await isSignedIn(one.browser)).toBe(false);
  });

  test('it does not start without a secret long enough, and never sends someone off the site', async () => {
    expect(() => behind([])).toThrow('proxySecrets');
    expect(() => behind(['short'])).toThrow('32 bytes');
    const landed = await behind().browser.send('/sign-in/proxy?returnTo=//evil.example', from({ 'x-sign-in-proof': secret, 'x-sign-in-id': 'person-one' }));
    expect(landed.headers.get('location')).toBe(`${SITE}/`);
  });
});
