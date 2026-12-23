/** Your site's settings. Everything secret comes from the environment, and a missing value stops the server when it starts. */
import { sessionCookie } from '@inregister/release/gateway';
import { createSignIn } from './oidc.ts';
import { developmentStore } from './store.ts';

const need = (name: string): string => process.env[name] || (() => { throw new Error(`${name} is not set.`); })();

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
  log: line => console.warn(line),
});
