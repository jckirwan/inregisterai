/**
 * SAML 2.0 sign-in where your own server is the service provider. `@node-saml/node-saml` reads the XML and checks every
 * signature; nothing here does. This file turns on each of its checks, adds the ones it leaves to its caller, and ties
 * an answer to the browser that asked.
 *
 * Under `path` (default `/sign-in`):
 * - `GET  <path>/start?returnTo=/somewhere`  sends the person to the identity provider
 * - `POST <path>/answer`                     takes its answer and signs them in (the "ACS" address)
 * - `GET  <path>/metadata`                   what the identity provider's people need from you
 * - `POST <path>/sign-out`                   signs out here, and at the identity provider when `logoutUrl` is set
 * - `GET or POST <path>/logout`              single logout messages from the identity provider
 */
import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';
import { SAML, ValidateInResponseTo } from '@node-saml/node-saml';
import type { CacheProvider, Profile, SamlConfig } from '@node-saml/node-saml';
import { endReplaced, goTo, hash, placeOnSite, plain, randomText, readCookie, reasonOf, seal, sessionIn, siteOrigin, tooMany, unseal } from './sessions.ts';
import type { Cookies, Person, Sessions, Store } from './sessions.ts';

export interface ServiceProviderOptions {
  /** Your site's address, such as `https://www.example.edu`. */
  readonly site: string;
  /** Your entity ID: the name the identity provider's people register you by. The answer's audience must be this. */
  readonly entityId: string;
  readonly identityProvider: {
    readonly entityId: string;
    readonly signInUrl: string;
    /** Its signing certificates, as PEM. Give the old and the new one while it changes over, then take the old one out. */
    readonly certificates: readonly string[];
    /** Its single logout address (HTTP-Redirect). Needs `signing`. Left out, sign-out is only on this site. */
    readonly logoutUrl?: string;
  };
  /** Signs your requests. `certificates[0]` belongs to `privateKey`; put your next one after it before you change over. */
  readonly signing?: { readonly privateKey: string; readonly certificates: readonly [string, ...string[]] };
  /** Needed when the identity provider encrypts what it says, as Shibboleth does unless told not to. */
  readonly decryption?: { readonly privateKey: string; readonly certificate: string };
  /**
   * The attribute that holds the person's lasting id, such as `urn:oasis:names:tc:SAML:attribute:pairwise-id`. Left out,
   * the answer's NameID is used, and it must be a persistent one.
   */
  readonly idAttribute?: string;
  /** Attributes to keep for your backend, by the names the identity provider sends. Every other one is dropped. */
  readonly keepAttributes?: readonly string[];
  /**
   * Also require the whole answer to be signed. The assertion must be signed either way. Always on with `decryption`, since
   * anyone can encrypt for your certificate: nothing is decrypted that the identity provider did not sign.
   */
  readonly requireSignedAnswer?: boolean;
  /** How far apart the two clocks may be. Default 30 seconds, at most 120. */
  readonly clockSkewSeconds?: number;
  readonly store: Store;
  readonly sessions: Sessions;
  readonly cookies: Cookies;
  /** Pages of your site to show after a sign-in that did not work, and after signing out. */
  readonly failedPage: string;
  readonly signedOutPage: string;
  readonly path?: string;
  /** Give `session => gateway.forget(session)`, so the gateway drops what it knew of a session at once. */
  readonly onEnd?: (session: string) => void;
  /** True refuses the request with 429. Give the limit your other public routes have: anyone may ask, and each start is kept for 15 minutes. */
  readonly over?: (request: Request) => boolean;
  /** Told what was refused and why. Never an answer, a session or an attribute. */
  readonly log?: (line: string) => void;
}

const PERSISTENT = 'urn:oasis:names:tc:SAML:2.0:nameid-format:persistent';
const BEARER = 'urn:oasis:names:tc:SAML:2.0:cm:bearer';
/** Emails and sign-in names: they change, and are given to someone else later. */
const NOT_LASTING = /mail|upn|principal.?name|eppn|^urn:oid:(0\.9\.2342\.19200300\.100\.1\.[13]|1\.3\.6\.1\.4\.1\.5923\.1\.1\.1\.6)$/i;
/** How long a person has to sign in at the identity provider. */
const ASKED_FOR = 15 * 60_000;
/** The oldest an assertion may be when it arrives, whatever it says of itself. */
const OLDEST_ASSERTION = 5 * 60_000;
/** The largest form taken. A real answer with 60 attributes and 300 groups is about 60 KB, and 80 KB encrypted. */
const MOST_BODY = 128 * 1024;
/** The largest logout message in an address, once it is unpacked. A real one is about 1 KB. */
const MOST_UNPACKED = 64 * 1024;
/**
 * The most `<` a message may hold. A real answer with 60 attributes and 300 groups has about 900. Reading XML takes time
 * that grows with the square of its parts, and a stranger's message is read before its signature is checked.
 */
const MOST_PARTS = 2000;
const inflate = promisify(inflateRaw) as (packed: Buffer, options: { maxOutputLength: number }) => Promise<Buffer>;
/**
 * Marks the browser that began a sign-in. The answer comes back as a POST from another site, and a browser sends no
 * SameSite=Lax cookie with that. So this one is SameSite=None. It is not a session: it only proves that the answer came
 * back to the browser that asked, so nobody can sign you in as them by posting their own answer from your browser.
 */
const ASKED_COOKIE = '__Host-saml-asked';

type Xml = { readonly $?: Readonly<Record<string, string>>; readonly [child: string]: unknown };
const childrenOf = (node: Xml | undefined, name: string): readonly Xml[] => {
  const found = node?.[name];
  return Array.isArray(found) ? (found as Xml[]) : [];
};

/** The body as form fields, never more than MOST_BODY of it. */
async function readForm(request: Request): Promise<URLSearchParams> {
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/x-www-form-urlencoded')) throw new Error('not a form');
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let next = await reader?.read(); next !== undefined && !next.done; next = await reader?.read()) {
    size += next.value.byteLength;
    if (size > MOST_BODY) {
      await reader?.cancel();
      throw new Error('the answer is too large');
    }
    parts.push(next.value);
  }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}

const only = (form: URLSearchParams, name: string): string | undefined => {
  const all = form.getAll(name);
  if (all.length > 1) throw new Error(`more than one ${name}`);
  return all[0];
};

function countParts(xml: string): void {
  let parts = 0;
  for (let at = xml.indexOf('<'); at !== -1; at = xml.indexOf('<', at + 1)) if (++parts > MOST_PARTS) throw new Error('the message has too many parts');
}

/** A message from a form, once it is known to be small enough to read. */
function messageIn(form: URLSearchParams, name: string): string {
  const message = only(form, name);
  if (message === undefined) throw new Error(`no ${name}`);
  countParts(Buffer.from(message, 'base64').toString('utf8'));
  return message;
}

/** The same for a message in an address, which arrives packed. Every escape must be whole, so the library reads what was checked here. */
async function checkQuery(query: string): Promise<void> {
  if (/%(?![0-9a-f]{2})/i.test(query)) throw new Error('the address is not well formed');
  const all = new URLSearchParams(query);
  const messages = [...all.getAll('SAMLRequest'), ...all.getAll('SAMLResponse')];
  if (messages.length !== 1) throw new Error('the address must hold one message');
  let xml: Buffer;
  try {
    xml = await inflate(Buffer.from(messages[0] ?? '', 'base64'), { maxOutputLength: MOST_UNPACKED });
  } catch {
    throw new Error('the message is too large or not packed as it should be');
  }
  countParts(xml.toString('utf8'));
}

export function createServiceProvider(options: ServiceProviderOptions): { owns(url: string): boolean; handle(request: Request): Promise<Response> } {
  const { store, sessions, cookies, identityProvider: idp, signing, decryption } = options;
  const origin = siteOrigin(options.site);
  const path = options.path ?? '/sign-in';
  const log = options.log ?? ((): void => undefined);
  const skew = options.clockSkewSeconds ?? 30;
  const answerUrl = `${origin}${path}/answer`;
  const logoutUrl = `${origin}${path}/logout`;
  const singleLogout = idp.logoutUrl !== undefined;
  const page = (name: string, wanted: string): string => {
    const found = placeOnSite(origin, wanted);
    if (found === undefined) throw new Error(`${name} must be a path on this site, such as "/".`);
    return found;
  };
  const failedPage = page('failedPage', options.failedPage);
  const signedOutPage = page('signedOutPage', options.signedOutPage);
  if (!(skew >= 0 && skew <= 120)) throw new Error('clockSkewSeconds must be from 0 to 120. Set the clock instead of allowing more.');
  if (idp.certificates.length === 0) throw new Error('Give at least one certificate of the identity provider.');
  if (options.idAttribute !== undefined && NOT_LASTING.test(options.idAttribute)) throw new Error(`"${options.idAttribute}" is an email or a sign-in name, which can be given to someone else later. Use a persistent id.`);
  if (decryption !== undefined && options.requireSignedAnswer === false) throw new Error('requireSignedAnswer cannot be off with "decryption": anyone can encrypt for your certificate.');
  if (singleLogout && signing === undefined) throw new Error('Single logout needs "signing": an identity provider must be able to tell that a logout request is yours.');

  /** The library's own memory, in the shared store: requests asked and not yet answered, and assertions already used. */
  const cacheProvider: CacheProvider = {
    async saveAsync(key, value) {
      await store.set(`saml:${key}`, value, Date.now() + ASKED_FOR);
      return { value, createdAt: Date.now() };
    },
    getAsync: async key => (await store.get(`saml:${key}`)) ?? null,
    removeAsync: async key => (key === null ? null : ((await store.take(`saml:${key}`)) ?? null)),
    consumeAsync: async key => (await store.take(`saml:${key}`)) ?? null,
    saveIfAbsentAsync: (key, value, until) => store.add(`saml:${key}`, value, until),
  };
  const config: SamlConfig = {
    callbackUrl: answerUrl,
    issuer: options.entityId,
    audience: options.entityId,
    entryPoint: idp.signInUrl,
    idpCert: [...idp.certificates],
    idpIssuer: idp.entityId,
    wantAssertionsSigned: true,
    wantAuthnResponseSigned: options.requireSignedAnswer ?? decryption !== undefined,
    validateInResponseTo: ValidateInResponseTo.always,
    requestIdExpirationPeriodMs: ASKED_FOR,
    rejectReplayedAssertions: true,
    acceptedClockSkewMs: skew * 1000,
    maxAssertionAgeMs: OLDEST_ASSERTION,
    cacheProvider,
    identifierFormat: options.idAttribute === undefined ? PERSISTENT : null,
    // Left on, the library asks for a password sign-in, which refuses people who use a passkey or a second factor.
    disableRequestedAuthnContext: true,
    signatureAlgorithm: 'sha256',
    digestAlgorithm: 'sha256',
    ...(signing === undefined ? {} : { privateKey: signing.privateKey }),
    ...(decryption === undefined ? {} : { decryptionPvk: decryption.privateKey }),
    ...(idp.logoutUrl === undefined ? {} : { logoutUrl: idp.logoutUrl, logoutCallbackUrl: logoutUrl }),
  };
  // Made once at start, so a wrong certificate or key stops the server and not a visitor.
  const saml = new SAML(config);
  const metadata = saml.generateServiceProviderMetadata(decryption?.certificate ?? null, signing === undefined ? null : [...signing.certificates]);

  const beforeKey = (browser: string): string => `before:${hash(browser)}`;
  /** Ends the session this browser had, and notes the new one, so of two sign-ins begun at once only the last one lives. */
  const replace = async (request: Request, browser: string, session: string): Promise<void> => {
    const old = new Set<string>();
    const sent = sessionIn(request, cookies);
    if (sent !== undefined) old.add(sent);
    try {
      const kept = await store.take(beforeKey(browser));
      if (kept !== undefined) old.add(unseal(kept, browser));
      await store.set(beforeKey(browser), seal(session, browser), Date.now() + ASKED_FOR);
    } catch (problem) {
      log(`sign-in: the session this browser had before could not be found (${reasonOf(problem)})`);
    }
    for (const one of old) await endReplaced(sessions, one, options.onEnd, log);
  };

  const start = async (request: Request): Promise<Response> => {
    const returnTo = placeOnSite(origin, new URL(request.url).searchParams.get('returnTo')) ?? `${origin}/`;
    const held = readCookie(request, ASKED_COOKIE);
    // Kept when there is one, so signing in from two tabs works in both.
    const browser = held !== undefined && /^[0-9a-f]{64}$/.test(held) ? held : randomText();
    const id = `_${randomText()}`;
    // The answer comes without the session cookie, so what this browser holds now is kept for it, sealed with the browser's mark.
    const now = sessionIn(request, cookies);
    if (now !== undefined) await store.set(beforeKey(browser), seal(now, browser), Date.now() + ASKED_FOR);
    await store.set(`asked:${id}`, JSON.stringify({ returnTo, browser: hash(browser) }), Date.now() + ASKED_FOR);
    // Where to go next stays on the server, under the request's id. No RelayState is sent, and none that comes back is read.
    const address = await new SAML({ ...config, generateUniqueId: () => id }).getAuthorizeUrlAsync('', {});
    return goTo(address, [`${ASKED_COOKIE}=${browser}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${ASKED_FOR / 1000}`]);
  };

  /**
   * What the library reads and leaves to its caller: the assertion must be for this address and answer this request, in
   * one and the same confirmation. `getAssertion()` gives only what the signature covers. Gives when the identity
   * provider says the session must end, if it does.
   */
  const checkAddressed = (profile: Profile, requestId: string): number | undefined => {
    const assertion = (profile.getAssertion?.() as { Assertion?: Xml } | undefined)?.Assertion;
    const now = Date.now();
    const forUs = childrenOf(childrenOf(assertion, 'Subject')[0], 'SubjectConfirmation').some(one => {
      const data = childrenOf(one, 'SubjectConfirmationData')[0]?.$;
      return one.$?.['Method'] === BEARER && data?.['Recipient'] === answerUrl && data['InResponseTo'] === requestId && Date.parse(data['NotOnOrAfter'] ?? '') + skew * 1000 > now;
    });
    if (!forUs) throw new Error('the assertion is not addressed to this site for this request');
    const ends = childrenOf(assertion, 'AuthnStatement').map(one => one.$?.['SessionNotOnOrAfter']).filter(one => one !== undefined).map(Date.parse);
    if (ends.some(Number.isNaN)) throw new Error('SessionNotOnOrAfter is not a time');
    return ends.length === 0 ? undefined : Math.min(...ends);
  };

  const personOf = (profile: Profile): Person => {
    // `attributes` holds only what was sent as an attribute, so none can pass for a field the library set.
    const sent = (profile['attributes'] ?? {}) as Readonly<Record<string, unknown>>;
    const valuesOf = (name: string): string[] => (Object.hasOwn(sent, name) ? [sent[name]].flat().filter((one): one is string => typeof one === 'string' && one !== '') : []);
    let id: string | undefined;
    if (options.idAttribute !== undefined) {
      const found = valuesOf(options.idAttribute);
      if (found.length !== 1) throw new Error(`the answer must hold "${options.idAttribute}" once`);
      id = found[0];
    } else if (profile.nameIDFormat === PERSISTENT) id = profile.nameID;
    if (id === undefined || id === '') throw new Error('the answer holds no persistent id');
    return {
      issuer: idp.entityId,
      id,
      attributes: Object.fromEntries((options.keepAttributes ?? []).map(name => [name, valuesOf(name)])),
      ...(profile.nameID === undefined
        ? {}
        : {
            nameId: {
              value: profile.nameID,
              format: profile.nameIDFormat ?? 'urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified',
              ...(profile.nameQualifier === undefined ? {} : { nameQualifier: profile.nameQualifier }),
              ...(profile.spNameQualifier === undefined ? {} : { spNameQualifier: profile.spNameQualifier }),
              ...(profile.sessionIndex === undefined ? {} : { sessionIndex: profile.sessionIndex }),
            },
          }),
    };
  };

  const answer = async (request: Request): Promise<Response> => {
    try {
      const SAMLResponse = messageIn(await readForm(request), 'SAMLResponse');
      const { profile } = await saml.validatePostResponseAsync({ SAMLResponse });
      const requestId = profile?.['inResponseTo'];
      if (profile === null || typeof requestId !== 'string') throw new Error('nobody was signed in');
      const endsBy = checkAddressed(profile, requestId);
      const asked = await store.take(`asked:${requestId}`);
      if (asked === undefined) throw new Error('this site did not ask for a sign-in with that id');
      const { returnTo, browser } = JSON.parse(asked) as { returnTo: string; browser: string };
      const held = readCookie(request, ASKED_COOKIE);
      if (held === undefined || hash(held) !== browser) throw new Error('the answer came back to another browser than the one that asked');
      const { session, maxAge } = await sessions.begin(personOf(profile), endsBy);
      await replace(request, held, session);
      return goTo(returnTo, [cookies.set(session, maxAge)]);
    } catch (problem) {
      log(`sign-in: refused an answer (${reasonOf(problem)})`);
      return goTo(failedPage);
    }
  };

  const signOut = async (request: Request): Promise<Response> => {
    // A browser says where a POST comes from. Another site may not sign people out of this one.
    if (request.headers.get('origin') !== origin) return plain(403, 'Sign out from this site only.');
    const session = sessionIn(request, cookies) ?? '';
    const person = await sessions.end(session);
    options.onEnd?.(session);
    const nameId = person?.nameId;
    if (!singleLogout || nameId === undefined) return goTo(signedOutPage, [cookies.clear()]);
    const profile = { issuer: idp.entityId, nameID: nameId.value, nameIDFormat: nameId.format, ...(nameId.nameQualifier === undefined ? {} : { nameQualifier: nameId.nameQualifier }), ...(nameId.spNameQualifier === undefined ? {} : { spNameQualifier: nameId.spNameQualifier }), ...(nameId.sessionIndex === undefined ? {} : { sessionIndex: nameId.sessionIndex }) };
    return goTo(await saml.getLogoutUrlAsync(profile, '', {}), [cookies.clear()]);
  };

  /** A logout message. Signed ones only: the calls below are the two that refuse a message with no signature. */
  const logout = async (request: Request): Promise<Response> => {
    if (!singleLogout) return plain(404, 'Nothing is served at this address.');
    try {
      const form = request.method === 'POST' ? await readForm(request) : undefined;
      const query = new URL(request.url).search.slice(1);
      const asks = (form ?? new URLSearchParams(query)).has('SAMLRequest');
      if (!asks) {
        // The answer to our own logout request. This site signed the person out before it asked, so only the log can differ.
        try {
          if (form === undefined) await checkQuery(query);
          const { loggedOut } = form === undefined ? await saml.validateRedirectAsync(query) : await saml.validatePostResponseAsync({ SAMLResponse: messageIn(form, 'SAMLResponse') });
          if (!loggedOut) throw new Error('not a logout answer');
        } catch (problem) {
          log(`sign-in: signed out here, but the identity provider did not confirm it did too (${reasonOf(problem)})`);
        }
        return goTo(signedOutPage);
      }
      if (form === undefined) await checkQuery(query);
      const { profile, relayState } = form === undefined ? await saml.validateRedirectAsync(query) : { ...(await saml.validatePostRequestAsync({ SAMLRequest: messageIn(form, 'SAMLRequest') })), relayState: only(form, 'RelayState') };
      if (profile === null || typeof profile.ID !== 'string') throw new Error('not a logout request');
      // Used once, so a copy of an old one cannot sign the person out again later.
      if (!(await store.add(`logout:${hash(profile.ID)}`, '1', Date.now() + 24 * 60 * 60_000))) throw new Error('this logout request was used before');
      // Every session the person has here, not only the one it names: the library reads the first of the names only.
      await sessions.endAllOf(idp.entityId, profile.nameID);
      return goTo(await saml.getLogoutResponseUrlAsync(profile, (relayState ?? '').slice(0, 80), {}, true));
    } catch (problem) {
      log(`sign-in: refused a logout message (${reasonOf(problem)})`);
      return plain(400, 'This logout message was not accepted.');
    }
  };

  const routes: Readonly<Record<string, (request: Request) => Promise<Response>>> = {
    'GET /start': start,
    'POST /answer': answer,
    'GET /metadata': async () => new Response(metadata, { headers: { 'content-type': 'application/samlmetadata+xml', 'x-content-type-options': 'nosniff' } }),
    'POST /sign-out': signOut,
    'GET /logout': logout,
    'POST /logout': logout,
  };
  return {
    owns: url => new URL(url, origin).pathname.startsWith(`${path}/`),
    async handle(request) {
      if (options.over?.(request) === true) return tooMany();
      const name = new URL(request.url).pathname.slice(path.length);
      const route = `${request.method} ${name}`;
      return Object.hasOwn(routes, route) && this.owns(request.url) ? (routes[route] as (request: Request) => Promise<Response>)(request) : plain(404, 'Nothing is served at this address.');
    },
  };
}
