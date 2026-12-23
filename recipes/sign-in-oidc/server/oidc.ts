/**
 * Sign-in with any provider that follows OpenID Connect, for a site that mounts the gateway. It is server code, and yours
 * to change. `handle` answers the browser; `adapter` is what the gateway asks. Every check of a token, a signature, a
 * state or a nonce is made by `openid-client`, and none here.
 *
 * It answers three addresses under its prefix (`/sign-in` by default), each with GET:
 * - `/start?to=/orders`: sends the browser to the provider. `to` is where to go after, on this site only.
 * - `/callback`: the provider sends the browser back here. Register this exact address with the provider.
 * - `/leave`: go here after the gateway's sign-out, to sign out of the provider too.
 */
import * as client from 'openid-client';
import type { SignInStore } from './store.ts';

export interface SignInOptions {
  /** Your site's own origin, such as `https://www.example.com`. Written here and never read from a request, whose host can be forged. */
  readonly site: string;
  /** The provider's issuer address, exactly as the provider gives it. */
  readonly issuer: string;
  readonly clientId: string;
  readonly clientSecret: string;
  /** How the secret is sent. Left out, in the body (`client_secret_post`). `client.ClientSecretBasic(secret)` for a provider set to that. */
  readonly clientAuthentication?: client.ClientAuth;
  readonly store: SignInStore;
  /** The gateway's own `sessionCookie`, with your adapter's name: `session => sessionCookie(session, { adapter: 'company-id', maxAge })`. */
  readonly sessionCookie: (session: string) => string;
  /** What to ask for. Default `openid offline_access`: who they are, and a refresh token. Add the scope of your own API. */
  readonly scope?: string;
  /** More to send with the sign-in request, where your provider needs it, such as an audience. */
  readonly parameters?: Readonly<Record<string, string>>;
  /**
   * Who may enter. Asked once, at sign-in, with the checked claims, and only `true` lets the person in. Trust the claim your
   * provider makes for this, such as `hd` or `tid`, and never the end of an email address. `'everyone'` lets in everyone the
   * provider signs in, which for a public provider is anyone at all. An issuer that serves many organisations refuses
   * `'everyone'`, because anyone can make an organisation there.
   */
  readonly allow: ((claims: client.IDToken) => boolean | Promise<boolean>) | 'everyone';
  /** How long a sign-in lasts at most, in seconds, however often it is refreshed. Default 12 hours. Give the cookie and the gateway the same `maxAge`. */
  readonly lasts?: number;
  /** Where these addresses are. Default `/sign-in`. */
  readonly prefix?: string;
  /** The page shown when a sign-in fails, given `?sign-in=cancelled`, `refused`, `expired`, `failed` or `unavailable`. Default `/`. */
  readonly failed?: string;
  /** The page shown after `/leave`. Register its full address with the provider as a sign-out address. Default `/`. */
  readonly signedOut?: string;
  /** Send the browser to the provider's own sign-out from `/leave`, when it has one. Default true. */
  readonly leaveProvider?: boolean;
  /** Revoke the refresh token at sign-out, when the provider can. Default true. */
  readonly revoke?: boolean;
  /**
   * Also revoke the refresh token of a session that a new sign-in in the same browser replaces. Default true. Set false for a
   * provider that ends the new sign-in with the old token, because both belong to one session or grant there. The token of
   * another person is revoked either way.
   */
  readonly revokeReplaced?: boolean;
  /** True refuses the request with 429. Use the limit your other public routes have: each start is kept for ten minutes. */
  readonly over?: (request: Request) => boolean;
  /** Told what failed, by step and error code. Never a token, a code, a session or an address. */
  readonly log?: (line: string) => void;
  readonly fetch?: client.CustomFetch;
}

/** What the gateway asks, by its fixed shape. */
export interface SignInAdapter {
  token(session: string): Promise<string | undefined>;
  refresh(session: string): Promise<string | undefined>;
  signOut(session: string): Promise<void>;
  subject(session: string): Promise<string | undefined>;
  justRenewed(session: string): Promise<boolean>;
}

export interface SignIn {
  /** Is this address one of ours? */
  owns(url: string | URL): boolean;
  handle(request: Request): Promise<Response>;
  readonly adapter: SignInAdapter;
}

/** One sign-in on its way, kept until the provider sends the browser back. */
interface Attempt {
  readonly nonce: string;
  readonly verifier: string;
  readonly to: string;
}

/**
 * One person signed in on one browser. It is kept under the first half of the session text, which stays the same for the
 * whole sign-in. The second half is new at each refresh. So whichever session text is shown, new or old, ends the one sign-in.
 */
interface Kept {
  readonly session: string;
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly issuer: string;
  readonly subject: string;
  readonly endsAt: number;
  /** The session the last refresh replaced, and when. */
  readonly replaced?: { readonly session: string; readonly at: number };
}

const ATTEMPT_COOKIE = '__Host-ir-sign-in';
const ATTEMPT_LASTS = 600;
/** Seconds the provider has to answer. */
const PROVIDER_WAIT = 10;
/** Longer than a refresh can take, so a lock is only left to run out when its server stopped. */
const LOCK_LASTS = 60;
const OTHER_WAIT = 15_000;
/** How long a person waits for the revocation of a token that is dropped. It goes on after that. */
const REVOKE_WAIT = 2_000;
/** As long as the gateway remembers that it renewed a session. */
const JUST_RENEWED = 10_000;
/** What `openid-client` makes for a random value. */
const RANDOM = /^[\w-]{43}$/;
const SESSION = /^([\w-]{43})\.[\w-]{43}$/;
/** The provider's answers that mean this person must sign in again. Any other failure means it cannot be told now. */
const SIGN_IN_AGAIN = new Set(['invalid_grant', 'interaction_required', 'login_required', 'consent_required']);

type Failure = 'cancelled' | 'refused' | 'expired' | 'failed' | 'unavailable';

function cookieOf(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return undefined;
}

/** An error's code, and nothing else of it: its message or cause can hold what the provider sent. */
function codeOf(problem: unknown): string {
  const { error, code } = (typeof problem === 'object' && problem !== null ? problem : {}) as { error?: unknown; code?: unknown };
  const said = typeof error === 'string' ? error : code;
  return typeof said === 'string' && /^[\w-]{1,60}$/.test(said) ? said : 'no code';
}

export function createSignIn(options: SignInOptions): SignIn {
  const { store } = options;
  const site = new URL(options.site);
  const here = site.hostname === 'localhost' || site.hostname === '127.0.0.1';
  if (site.origin !== options.site || (site.protocol !== 'https:' && !here)) throw new Error('"site" must be your site\'s https origin with nothing after it, such as https://www.example.com.');
  if (options.clientId === '' || options.clientSecret === '') throw new Error('The client id or secret is empty. Give both, so a missing one stops the server when it starts.');
  if (typeof options.allow !== 'function' && options.allow !== 'everyone') throw new Error('Say who may enter: give "allow" a function of the claims, or \'everyone\' to let in everyone the provider signs in.');
  const allow = options.allow;
  const scope = options.scope ?? 'openid offline_access';
  if (!scope.split(' ').includes('openid')) throw new Error('"scope" must include openid.');
  const sessionCookieName = options.sessionCookie('name').split('=', 1)[0] ?? '';
  const prefix = (options.prefix ?? '/sign-in').replace(/\/+$/, '');
  const callback = `${site.origin}${prefix}/callback`;
  const lasts = options.lasts ?? 12 * 60 * 60;
  const log = options.log ?? ((): void => undefined);

  let found: Promise<client.Configuration> | undefined;
  /** The provider's addresses and keys, asked for once. A failure is not kept, so the next request asks again. */
  const provider = (): Promise<client.Configuration> => {
    const asked = (found ??= (async () => {
      const config = await client.discovery(new URL(options.issuer), options.clientId, options.clientSecret, options.clientAuthentication, {
        timeout: PROVIDER_WAIT,
        // Check the signature of each ID token too, not only that it came over https.
        execute: [client.enableNonRepudiationChecks],
        ...(options.fetch === undefined ? {} : { [client.customFetch]: options.fetch }),
      });
      if (config.serverMetadata().issuer.includes('{') && allow === 'everyone') {
        log('sign-in: this issuer serves many organisations, and anyone can make one, so "everyone" is refused. Give "allow" a function that checks the organisation, or use the address of your own.');
        throw new Error('This issuer needs a function as "allow".');
      }
      return config;
    })());
    asked.catch(() => {
      if (found === asked) found = undefined;
    });
    return asked;
  };

  const go = (to: string, cookies: readonly string[] = []): Response => {
    const headers = new Headers({ location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
    for (const cookie of cookies) headers.append('set-cookie', cookie);
    return new Response(null, { status: 303, headers });
  };
  const attemptCookie = (value: string, seconds: number): string => `${ATTEMPT_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
  const failed = (why: Failure): Response => {
    const page = new URL(options.failed ?? '/', site);
    page.searchParams.set('sign-in', why);
    return go(page.href);
  };
  /** A whole address on this site, or its front page. It is always sent with the origin, so `//other.example` cannot leave. */
  const onThisSite = (asked: string | null): string => {
    const home = `${site.origin}/`;
    if (asked === null || asked.length > 2000 || !URL.canParse(asked, site)) return home;
    const to = new URL(asked, site);
    return to.origin === site.origin && to.username === '' && to.password === '' && !owns(to) ? to.href : home;
  };
  const owns = (url: string | URL): boolean => new URL(url, site).pathname.startsWith(`${prefix}/`);

  const signInKey = (family: string): string => `sign-in:${family}`;
  const load = async (session: string): Promise<{ readonly family: string; readonly kept: Kept } | undefined> => {
    const family = SESSION.exec(session)?.[1];
    if (family === undefined) return undefined;
    const text = await store.get(signInKey(family));
    if (text === undefined) return undefined;
    const kept = JSON.parse(text) as Kept;
    return kept.endsAt > Date.now() ? { family, kept } : undefined;
  };
  /** What is kept for the session a browser holds now. A replaced session finds nothing. */
  const current = async (session: string): Promise<Kept | undefined> => {
    const one = await load(session);
    return one?.kept.session === session ? one.kept : undefined;
  };
  const secondsLeft = (kept: Kept): number => Math.max(1, Math.ceil((kept.endsAt - Date.now()) / 1000));
  /** The session text in the browser's cookie, without the adapter's name in front of it. */
  const heldBy = (request: Request): string => cookieOf(request, sessionCookieName)?.replace(/^[a-z0-9-]+~/, '') ?? '';

  const start = async (request: Request): Promise<Response> => {
    const config = await provider();
    // One browser may have several tabs signing in, so a good cookie is kept and each attempt has its own state.
    const held = cookieOf(request, ATTEMPT_COOKIE);
    const browser = held !== undefined && RANDOM.test(held) ? held : client.randomState();
    const state = client.randomState();
    const attempt: Attempt = { nonce: client.randomNonce(), verifier: client.randomPKCECodeVerifier(), to: onThisSite(new URL(request.url).searchParams.get('to')) };
    await store.set(`attempt:${browser}:${state}`, JSON.stringify(attempt), ATTEMPT_LASTS);
    const address = client.buildAuthorizationUrl(config, {
      ...options.parameters,
      response_type: 'code',
      redirect_uri: callback,
      scope,
      state,
      nonce: attempt.nonce,
      code_challenge: await client.calculatePKCECodeChallenge(attempt.verifier),
      code_challenge_method: 'S256',
    });
    return go(address.href, [attemptCookie(browser, ATTEMPT_LASTS)]);
  };

  const finish = async (request: Request): Promise<Response> => {
    const { search, searchParams } = new URL(request.url);
    const browser = cookieOf(request, ATTEMPT_COOKIE) ?? '';
    const state = searchParams.get('state') ?? '';
    if (!RANDOM.test(browser) || !RANDOM.test(state)) return failed('expired');
    // Found only by this browser's cookie and this state together, and taken, so an answer works once.
    const text = await store.take(`attempt:${browser}:${state}`);
    if (text === undefined) return failed('expired');
    const attempt = JSON.parse(text) as Attempt;
    const config = await provider();
    let tokens: Awaited<ReturnType<typeof client.authorizationCodeGrant>>;
    try {
      // The registered address with the provider's answer on it. The request's own host is not trusted.
      tokens = await client.authorizationCodeGrant(config, new URL(`${callback}${search}`), { expectedState: state, expectedNonce: attempt.nonce, pkceCodeVerifier: attempt.verifier, idTokenExpected: true });
    } catch (problem) {
      log(`sign-in: the provider's answer was refused (${codeOf(problem)})`);
      return failed(problem instanceof client.AuthorizationResponseError && problem.error === 'access_denied' ? 'cancelled' : 'failed');
    }
    let kept: Kept;
    try {
      const claims = tokens.claims();
      if (claims === undefined || (allow !== 'everyone' && (await allow(claims)) !== true)) {
        log('sign-in: "allow" did not let this person in');
        await drop(tokens.refresh_token);
        return failed('refused');
      }
      // Always a new session, so one planted before the sign-in is worth nothing.
      const family = client.randomState();
      kept = {
        session: `${family}.${client.randomState()}`,
        accessToken: tokens.access_token,
        ...(tokens.refresh_token === undefined ? {} : { refreshToken: tokens.refresh_token }),
        issuer: claims.iss,
        subject: claims.sub,
        endsAt: Date.now() + lasts * 1000,
      };
      await store.set(signInKey(family), JSON.stringify(kept), lasts);
    } catch (problem) {
      await drop(tokens.refresh_token);
      throw problem;
    }
    await endReplaced(heldBy(request), kept);
    return go(attempt.to, [options.sessionCookie(kept.session), attemptCookie('', 0)]);
  };

  /** Ends the session this browser had before a new sign-in. The new one is kept already, so nothing here may stop it. */
  const endReplaced = async (session: string, by: Kept): Promise<void> => {
    const family = SESSION.exec(session)?.[1];
    if (family === undefined) return;
    try {
      const text = await store.take(signInKey(family));
      if (text === undefined) return;
      const old = JSON.parse(text) as Kept;
      const samePerson = old.issuer === by.issuer && old.subject === by.subject;
      if (options.revokeReplaced !== false || !samePerson) await drop(old.refreshToken);
    } catch (problem) {
      log(`sign-in: the session before this one could not be ended (${codeOf(problem)})`);
    }
  };

  const leave = async (request: Request): Promise<Response> => {
    const page = new URL(options.signedOut ?? '/', site).href;
    // Still signed in here: the gateway's sign-out comes first. So a link from another site can sign no one out.
    if ((await current(heldBy(request))) !== undefined) return go(page);
    if (options.leaveProvider === false) return go(page);
    const config = await provider();
    if (config.serverMetadata().end_session_endpoint === undefined) return go(page);
    // No `id_token_hint`: it would put a token in the browser's address bar and history. The provider may ask the person to confirm.
    return go(client.buildEndSessionUrl(config, { post_logout_redirect_uri: page }).href);
  };

  /** Another request, here or on another copy, is refreshing this sign-in. Waits for it, and never sends the refresh token a second time. */
  const waitForOther = async (session: string, lock: string): Promise<undefined> => {
    for (const end = Date.now() + OTHER_WAIT; Date.now() < end; ) {
      await new Promise(done => setTimeout(done, 100));
      const running = await store.get(lock);
      // Replaced or ended: `justRenewed` tells the gateway which.
      if ((await current(session)) === undefined) return undefined;
      if (running === undefined) break;
    }
    throw new Error('The refresh did not finish.');
  };

  const adapter: SignInAdapter = {
    async token(session) {
      return (await current(session))?.accessToken;
    },

    async refresh(session) {
      const family = SESSION.exec(session)?.[1];
      if (family === undefined || (await current(session)) === undefined) return undefined;
      const lock = `refreshing:${family}`;
      if (!(await store.set(lock, '1', LOCK_LASTS, 'absent'))) return waitForOther(session, lock);
      try {
        // Read again under the lock: another request may have finished just before.
        const kept = await current(session);
        if (kept?.refreshToken === undefined) return undefined;
        let tokens: Awaited<ReturnType<typeof client.refreshTokenGrant>>;
        try {
          tokens = await client.refreshTokenGrant(await provider(), kept.refreshToken);
        } catch (problem) {
          log(`sign-in: a refresh failed (${codeOf(problem)})`);
          // A fault is not a refusal: thrown, the gateway answers 503 and signs no one out.
          if (!(problem instanceof client.ResponseBodyError) || !SIGN_IN_AGAIN.has(problem.error)) throw problem;
          await store.take(signInKey(family));
          // Any refusal but this one can leave the token good at the provider.
          if (problem.error !== 'invalid_grant') await drop(kept.refreshToken);
          return undefined;
        }
        const claims = tokens.claims();
        if (claims !== undefined && (claims.sub !== kept.subject || claims.iss !== kept.issuer)) {
          log('sign-in: a refresh answered for someone else, so the sign-in was ended');
          await store.take(signInKey(family));
          await Promise.all([...new Set([tokens.refresh_token, kept.refreshToken])].map(drop));
          return undefined;
        }
        // A provider that rotates gives a new refresh token. One that does not gives none, and the old one stays good.
        const refreshToken = tokens.refresh_token ?? kept.refreshToken;
        const next: Kept = { ...kept, session: `${family}.${client.randomState()}`, accessToken: tokens.access_token, refreshToken, replaced: { session, at: Date.now() } };
        // Written only over a sign-in that is still there, so a sign-out made meanwhile holds.
        let written: boolean;
        try {
          written = await store.set(signInKey(family), JSON.stringify(next), secondsLeft(kept), 'present');
        } catch (problem) {
          // The store still holds the old token. When that is the one in hand, it is still in use.
          if (refreshToken !== kept.refreshToken) await drop(refreshToken);
          throw problem;
        }
        if (written) return next.session;
        await revoke(refreshToken);
        return undefined;
      } finally {
        await store.take(lock);
      }
    },

    async signOut(session) {
      const family = SESSION.exec(session)?.[1];
      const text = family === undefined ? undefined : await store.take(signInKey(family));
      if (text !== undefined) await revoke((JSON.parse(text) as Kept).refreshToken);
    },

    async subject(session) {
      // The same person has the same subject at one issuer, and only there, so both are needed.
      const kept = await current(session);
      return kept === undefined ? undefined : JSON.stringify([kept.issuer, kept.subject]);
    },

    async justRenewed(session) {
      const replaced = (await load(session))?.kept.replaced;
      return replaced?.session === session && Date.now() - replaced.at < JUST_RENEWED;
    },
  };

  /** Ends the refresh token at the provider, where it can. A failure is thrown: the token may still be good there. */
  const revoke = async (refreshToken: string | undefined): Promise<void> => {
    if (refreshToken === undefined || options.revoke === false) return;
    const config = await provider();
    if (config.serverMetadata().revocation_endpoint !== undefined) await client.tokenRevocation(config, refreshToken, { token_type_hint: 'refresh_token' });
  };

  /** Revokes a token that is about to be forgotten. A failure is logged and stops nothing, and no one waits long for it. */
  const drop = async (refreshToken: string | undefined): Promise<void> => {
    const revoking = revoke(refreshToken).catch((problem: unknown) => log(`sign-in: a token that was dropped could not be revoked (${codeOf(problem)})`));
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([revoking, new Promise<void>(done => (timer = setTimeout(done, REVOKE_WAIT)))]);
    clearTimeout(timer);
  };

  const routes: Readonly<Record<string, (request: Request) => Promise<Response>>> = { '/start': start, '/callback': finish, '/leave': leave };

  return {
    owns,
    adapter,
    async handle(request) {
      const path = new URL(request.url).pathname.slice(prefix.length);
      const route = owns(request.url) && Object.hasOwn(routes, path) ? routes[path] : undefined;
      if (route === undefined) return new Response(null, { status: 404 });
      if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET' } });
      if (options.over?.(request) === true) return new Response(null, { status: 429, headers: { 'retry-after': '30' } });
      try {
        return await route(request);
      } catch (problem) {
        log(`sign-in: ${path} failed (${codeOf(problem)})`);
        return failed('unavailable');
      }
    },
  };
}
