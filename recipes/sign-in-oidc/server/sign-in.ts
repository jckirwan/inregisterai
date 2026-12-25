/** Your site's settings. Everything secret comes from the environment, and a missing value stops the server when it starts. */
import { limitCallers, sessionCookie } from '@inregister/release/gateway';
import { createSignIn } from './oidc.ts';
import { developmentStore } from './store.ts';

const need = (name: string): string => process.env[name] || (() => { throw new Error(`${name} is not set.`); })();

/**
 * The address your server's socket saw, for the limit on each caller. Give the gateway this same function. Write yours, such
 * as `server.requestIP(request).address` in Bun. Until you do, every sign-in is refused. Never read a header a visitor can send.
 */
export const clientOf = (_request: Request): string => { throw new Error('Write clientOf in sign-in.ts: the address your server\'s socket saw.'); };

/** Twelve hours, in seconds. Give the gateway the same `maxAge`. */
export const maxAge = 12 * 60 * 60;

export const signIn = createSignIn({
  site: need('SITE_ORIGIN'),
  issuer: need('OIDC_ISSUER'),
  clientId: need('OIDC_CLIENT_ID'),
  clientSecret: need('OIDC_CLIENT_SECRET'),
  // Who may enter. This lets no one in until you write your own rule: see "Who may enter" in the README.
  allow: () => false,
  // Change this for a store in your own database before you go live. It refuses to start in production.
  store: developmentStore(),
  sessionCookie: session => sessionCookie(session, { adapter: 'company-id', maxAge }),
  lasts: maxAge,
  // Anyone may ask for `/sign-in/start`, and each one is written to your store.
  over: limitCallers(clientOf),
  log: line => console.warn(line),
});
