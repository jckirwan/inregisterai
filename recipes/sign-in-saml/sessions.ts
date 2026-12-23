/**
 * The visitor's session on your own server, and the adapter that hands it to the gateway (record 0060).
 *
 * Both ways of signing in (service-provider.ts and behind-proxy.ts) end here: they say who the person is, and this file
 * makes a session of its own for them. The cookie holds a random text and nothing else. What the identity provider said
 * is kept in the store, on the server, and is never sent to the browser.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** Who signed in, as the identity provider said. Kept in the store. */
export interface Person {
  /** The identity provider that said so: its entity ID. */
  readonly issuer: string;
  /** An id that stays the same for one person and is never given to another. Never an email address: those change hands. */
  readonly id: string;
  /** Only the attributes you asked for by name. */
  readonly attributes: Readonly<Record<string, readonly string[]>>;
  /** What single logout needs to name this person at the identity provider. */
  readonly nameId?: { readonly value: string; readonly format: string; readonly nameQualifier?: string; readonly spNameQualifier?: string; readonly sessionIndex?: string };
}

/**
 * Where sessions and one-time marks are kept. Every time is in milliseconds since 1970, and a key past its time is gone.
 * With more than one copy of your server, all of them share one store. When the store cannot answer, throw: the gateway
 * then says "try again" and signs nobody out (0075).
 */
export interface Store {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, until: number): Promise<void>;
  /** Sets the key only if it is not there, in one step (Redis `SET NX PXAT`). True when it was set. */
  add(key: string, value: string, until: number): Promise<boolean>;
  /** Removes the key and gives what it held, in one step (Redis `GETDEL`). */
  take(key: string): Promise<string | undefined>;
}

/** FOR DEVELOPMENT ONLY. It forgets everyone when the server stops, and two copies of a server do not share it. */
export function developmentStore(): Store {
  if (process.env['NODE_ENV'] === 'production') throw new Error('developmentStore() is for development only. Give a store that every copy of your server shares.');
  const held = new Map<string, { readonly value: string; readonly until: number }>();
  const live = (key: string): string | undefined => {
    const one = held.get(key);
    if (one !== undefined && one.until > Date.now()) return one.value;
    held.delete(key);
    return undefined;
  };
  const set = (key: string, value: string, until: number): void => {
    if (held.size >= 10_000) for (const old of [...held.keys()]) live(old);
    if (held.size >= 10_000) held.delete(held.keys().next().value as string);
    held.set(key, { value, until });
  };
  return {
    get: async key => live(key),
    set: async (key, value, until) => set(key, value, until),
    add: async (key, value, until) => {
      if (live(key) !== undefined) return false;
      set(key, value, until);
      return true;
    },
    take: async key => {
      const value = live(key);
      held.delete(key);
      return value;
    },
  };
}

/**
 * What your backend is sent for a signed-in person. SAML gives no access token, so there are two honest choices:
 * - `makeToken`: your server signs a short-lived token of its own, with a maintained library, and your backend trusts your
 *   server's key.
 * - `'shared-session'`: your backend is sent the session itself and looks it up in the same store.
 */
export type ForBackend = { readonly makeToken: (person: Person) => Promise<string> } | 'shared-session';

export interface Sessions {
  /** Makes a new session for this person. Always a new one, so a session set before signing in is never taken up. */
  begin(person: Person, endsBy?: number): Promise<{ readonly session: string; readonly maxAge: number }>;
  /** The person a session belongs to, or `undefined` when there is no such session. Throws when the store cannot answer. */
  read(session: string): Promise<Person | undefined>;
  /** Ends one session and gives whose it was. */
  end(session: string): Promise<Person | undefined>;
  /** Ends every session this site has for the person the identity provider knows by this name. */
  endAllOf(issuer: string, nameId: string): Promise<void>;
  /** The gateway's adapter, in its fixed shape. */
  readonly adapter: {
    token(session: string): Promise<string | undefined>;
    refresh(session: string): Promise<string | undefined>;
    signOut(session: string): Promise<void>;
    subject(session: string): Promise<string | undefined>;
  };
}

export const hash = (text: string): string => createHash('sha256').update(text).digest('hex');
export const randomText = (): string => randomBytes(32).toString('hex');

export function createSessions(options: { readonly store: Store; readonly forBackend: ForBackend; /** The longest a session lasts. Default 8 hours. */ readonly seconds?: number }): Sessions {
  const { store, forBackend } = options;
  const longest = (options.seconds ?? 8 * 60 * 60) * 1000;
  // The store holds a hash of the session, so a copy of the store is not a set of working cookies.
  const keyOf = (session: string): string => `session:${hash(session)}`;
  const endedKey = (issuer: string, nameId: string): string => `ended:${hash(JSON.stringify([issuer, nameId]))}`;
  const wellFormed = (session: string): boolean => /^[0-9a-f]{64}$/.test(session);

  const read = async (session: string): Promise<Person | undefined> => {
    if (!wellFormed(session)) return undefined;
    const text = await store.get(keyOf(session));
    if (text === undefined) return undefined;
    const { person, began } = JSON.parse(text) as { person: Person; began: number };
    const ended = person.nameId === undefined ? undefined : await store.get(endedKey(person.issuer, person.nameId.value));
    return ended !== undefined && began <= Number(ended) ? undefined : person;
  };
  const end = async (session: string): Promise<Person | undefined> => {
    if (!wellFormed(session)) return undefined;
    const text = await store.take(keyOf(session));
    return text === undefined ? undefined : (JSON.parse(text) as { person: Person }).person;
  };
  return {
    async begin(person, endsBy) {
      const began = Date.now();
      const until = Math.min(began + longest, endsBy ?? Infinity);
      if (!(until > began)) throw new Error('the identity provider says this session is already over');
      const session = randomText();
      await store.set(keyOf(session), JSON.stringify({ person, began }), until);
      return { session, maxAge: Math.floor((until - began) / 1000) };
    },
    read,
    end,
    async endAllOf(issuer, nameId) {
      const now = Date.now();
      await store.set(endedKey(issuer, nameId), String(now), now + longest);
    },
    adapter: {
      async token(session) {
        const person = await read(session);
        if (person === undefined) return undefined;
        return forBackend === 'shared-session' ? session : forBackend.makeToken(person);
      },
      // SAML has no way to renew a session behind the page. When your backend refuses the token, the gateway signs the
      // visitor out and the page shows its sign-in step, keeping what they typed. If the identity provider still knows
      // them, signing in again asks for no password.
      refresh: async () => undefined,
      async signOut(session) {
        await end(session);
      },
      async subject(session) {
        const person = await read(session);
        return person === undefined ? undefined : JSON.stringify([person.issuer, person.id]);
      },
    },
  };
}

/** How a sign-in sets and clears the gateway's cookie: give the gateway's own `sessionCookie` and `clearSessionCookie`. */
export interface Cookies {
  set(session: string, maxAge: number): string;
  clear(): string;
  /** The cookie's name. Default `__Host-ir-session`, as the gateway's. */
  readonly name?: string;
}

/** The session a request's cookie holds. The gateway's cookie may name its adapter before it: `<adapter>~<session>`. */
export function sessionIn(request: Request, cookies: Cookies): string | undefined {
  const cookie = readCookie(request, cookies.name ?? '__Host-ir-session');
  return cookie === undefined ? undefined : cookie.slice(cookie.indexOf('~') + 1);
}

/** Ends the session a new sign-in in the same browser replaces. A failure is logged and stops no one. */
export async function endReplaced(sessions: Sessions, old: string, onEnd: ((session: string) => void) | undefined, log: (line: string) => void): Promise<void> {
  try {
    await sessions.end(old);
    onEnd?.(old);
  } catch (problem) {
    log(`sign-in: the session this browser had before could not be ended (${reasonOf(problem)})`);
  }
}

/** Text only the holder of `key` can read back, so what is kept in the store is no use without the browser's cookie. */
export function seal(text: string, key: string): string {
  const start = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', createHash('sha256').update(`seal:${key}`).digest(), start);
  return Buffer.concat([start, cipher.update(text, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64');
}
export function unseal(sealed: string, key: string): string {
  const bytes = Buffer.from(sealed, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', createHash('sha256').update(`seal:${key}`).digest(), bytes.subarray(0, 12), { authTagLength: 16 });
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString('utf8');
}

/** Your site's own origin, from what you configured and never from a request: behind a proxy a request may say another. */
export function siteOrigin(site: string): string {
  const url = new URL(site);
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error(`The site's address must be https, not "${site}".`);
  return url.origin;
}

/**
 * A place on this site to go to after signing in, as a whole address, or `undefined` when it would leave the site. The
 * whole address is given back, never the path alone: a path such as `/.//other.example` is read as another site.
 */
export function placeOnSite(origin: string, wanted: string | null): string | undefined {
  if (wanted === null || wanted.length > 2000 || !wanted.startsWith('/')) return undefined;
  try {
    const url = new URL(wanted, origin);
    return url.origin === origin && url.username === '' && url.password === '' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Sends the browser on with a GET. Nothing of the sign-in is in the answer but the cookies. */
export function goTo(address: string, cookies: readonly string[] = []): Response {
  const headers = new Headers({ location: address, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
}

export const tooMany = (): Response => new Response(null, { status: 429, headers: { 'retry-after': '30' } });

export const plain = (status: number, text: string): Response => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export function readCookie(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at < 0 || part.slice(0, at).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(at + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Why something was refused, safe to put on one line of a log: a stranger may have written part of it. */
export const reasonOf = (problem: unknown): string => (problem instanceof Error ? problem.message : 'unknown').replace(/[^\x20-\x7e]/g, ' ').slice(0, 200);
