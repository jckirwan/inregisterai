/**
 * SAML sign-in where the web server in front of your app is the service provider: Shibboleth SP or mod_auth_mellon. It
 * talks to the identity provider and tells your app who the person is in request headers.
 *
 * A header is only text, and anyone can send one. So these headers are believed on one address only, and only with a
 * secret that the proxy adds and no visitor can know. Without a secret this does not start. The rest is the proxy's to
 * keep: it must SET each header on that address, replacing what the visitor sent (see README.md).
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { endReplaced, goTo, placeOnSite, plain, reasonOf, sessionIn, siteOrigin, tooMany } from './sessions.ts';
import type { Cookies, Sessions } from './sessions.ts';

export interface BehindProxyOptions {
  readonly site: string;
  /** The identity provider's entity ID, or your proxy's when it speaks for several. */
  readonly issuer: string;
  /** What the proxy sends in `x-sign-in-proof`: at least 32 bytes each. Give the old and the new one while you change it. */
  readonly proxySecrets: readonly string[];
  /** The header that holds the person's lasting id: a persistent id or `pairwise-id`, never an email. Default `x-sign-in-id`. */
  readonly idHeader?: string;
  /** Attributes to keep for your backend, each with its header, such as `{ affiliation: 'x-sign-in-affiliation' }`. */
  readonly attributeHeaders?: Readonly<Record<string, string>>;
  readonly sessions: Sessions;
  readonly cookies: Cookies;
  readonly failedPage: string;
  /** The one address the proxy protects. Default `/sign-in/proxy`. */
  readonly path?: string;
  /** Give `session => gateway.forget(session)`, so the gateway drops what it knew of a session a new sign-in replaces. */
  readonly onEnd?: (session: string) => void;
  /** True refuses the request with 429. Give the limit your other public routes have. */
  readonly over?: (request: Request) => boolean;
  readonly log?: (line: string) => void;
}

const PROOF = 'x-sign-in-proof';
const digest = (text: string): Buffer => createHash('sha256').update(text).digest();

export function createBehindProxy(options: BehindProxyOptions): { owns(url: string): boolean; handle(request: Request): Promise<Response> } {
  const origin = siteOrigin(options.site);
  const log = options.log ?? ((): void => undefined);
  const path = options.path ?? '/sign-in/proxy';
  const failedPage = placeOnSite(origin, options.failedPage);
  if (failedPage === undefined) throw new Error('failedPage must be a path on this site, such as "/".');
  if (options.proxySecrets.length === 0 || options.proxySecrets.some(secret => Buffer.byteLength(secret) < 32)) throw new Error('Give proxySecrets, at least 32 bytes each. Without one, anyone who can send a header could sign in as anyone.');
  const secrets = options.proxySecrets.map(digest);
  const idHeader = options.idHeader ?? 'x-sign-in-id';
  /** A header's text. Apache writes `(null)` for a value it does not have, which must never become a person. */
  const read = (request: Request, name: string): string => {
    const text = request.headers.get(name)?.trim() ?? '';
    return text === '(null)' ? '' : text;
  };
  return {
    owns: url => new URL(url, origin).pathname === path,
    async handle(request) {
      if (options.over?.(request) === true) return tooMany();
      if (!this.owns(request.url)) return plain(404, 'Nothing is served at this address.');
      if (request.method !== 'GET') return plain(405, 'Sign in with GET.');
      try {
        const proof = digest(request.headers.get(PROOF) ?? '');
        // Each secret is compared in full, so the time taken tells nothing.
        if (!secrets.map(secret => timingSafeEqual(secret, proof)).includes(true)) throw new Error('the request did not prove it came through the proxy');
        const id = read(request, idHeader);
        if (id === '') throw new Error('the proxy named nobody');
        // Two headers of one name arrive joined with a comma, and several values with a semicolon. Neither is one person.
        if (id.length > 1000 || /[,;\s]/.test(id)) throw new Error('the proxy gave more than one id: it must set the header, not add to it');
        const attributes = Object.fromEntries(Object.entries(options.attributeHeaders ?? {}).map(([name, header]) => [name, read(request, header).split(';').filter(one => one !== '')]));
        const { session, maxAge } = await options.sessions.begin({ issuer: options.issuer, id, attributes });
        const old = sessionIn(request, options.cookies);
        if (old !== undefined) await endReplaced(options.sessions, old, options.onEnd, log);
        return goTo(placeOnSite(origin, new URL(request.url).searchParams.get('returnTo')) ?? `${origin}/`, [options.cookies.set(session, maxAge)]);
      } catch (problem) {
        log(`sign-in: refused (${reasonOf(problem)})`);
        return goTo(failedPage);
      }
    },
  };
}
