# Sign in with SAML 2.0

For Shibboleth and other university or company single sign-on. This is server code you copy and own. It signs a person in, keeps their session on your server, and gives the [gateway](../../docs/sign-in.md) an adapter. The gateway knows nothing about SAML.

| File | What it is |
|---|---|
| `sessions.ts` | The session, the store it is kept in, and the adapter. Both ways below use it |
| `service-provider.ts` | **Way 1.** Your server is the service provider, with `@node-saml/node-saml` 5 |
| `behind-proxy.ts` | **Way 2.** Shibboleth SP or mod_auth_mellon in front of your app is the service provider |

## Wire it up

```ts
// server/sign-in.ts. `need(name)` reads a value and stops the server when it is missing (docs/sign-in.md).
export const sessions = createSessions({ store, forBackend: { makeToken } });
const cookies = { set: (session, maxAge) => sessionCookie(session, { adapter: 'single-sign-on', maxAge }), clear: () => clearSessionCookie() };
export const signIn = createServiceProvider({
  site: 'https://www.example.edu', entityId: 'https://www.example.edu/saml', store, sessions, cookies,
  identityProvider: { entityId: need('IDP_ENTITY_ID'), signInUrl: need('IDP_SIGN_IN_URL'), certificates: [need('IDP_CERTIFICATE')] },
  over: limitCallers(clientOf), // `clientOf` as you give the gateway. `limitCallers` comes from the gateway too
  failedPage: '/sign-in-failed', signedOutPage: '/', onEnd: session => gateway.forget(session), log: console.warn,
});
// In your server: if (signIn.owns(request.url)) return signIn.handle(request);
```

The provider's code (`providers/single-sign-on.ts`, beside its card) is one line for each function: `export const token = sessions.adapter.token;`, and the same for `refresh`, `signOut` and `subject`. Your sign-in page links to `/sign-in/start?returnTo=/orders`. Give the identity provider's people `/sign-in/metadata`. Keep `over`: anyone may ask for these addresses, and each start is written to your store.

`developmentStore()` is for development only and does not start in production. Give a store all copies of your server share, with `add` and `take` done in one step (Redis `SET NX PXAT` and `GETDEL`).

## What your backend is sent

SAML gives no access token. Choose one:

- **A token your server makes**, trusted by your backend because it knows your server's public key. Use a maintained library, such as `jose`: `new SignJWT({}).setProtectedHeader({ alg: 'ES256' }).setIssuer(site).setAudience(backend).setSubject(person.id).setIssuedAt().setExpirationTime('2m').sign(key)`. Your backend checks the signature, issuer, audience and time.
- **The session itself**: `forBackend: 'shared-session'`. Your backend looks it up in the same store. Use source `visitor-session`, give the gateway `visitor: sessions.adapter`, and name the cookie's adapter `visitor`.

**Nothing renews a SAML session behind the page.** When your backend answers 401, the visitor is signed out, the page shows its sign-in step, and the gateway keeps what they typed. If the identity provider still knows them, they get back in with no password.

## Way 1: what is checked

- The assertion is signed by a certificate you gave, is from your identity provider, and is for your entity ID and your answer address. It is at most 5 minutes old, with 30 seconds for clocks that differ.
- It answers a request this site made, from this same browser, and is used once. A sign-in begun at the identity provider's own portal is refused: link the portal to `/sign-in/start`.
- The answer is a POST from another site, so a `SameSite=Lax` cookie is not sent with it. A second cookie, `SameSite=None`, marks the browser that asked. It is not a session.
- Where to go next is kept on the server. `RelayState` is neither sent nor read, so it cannot send anyone away.
- A message is at most 128 KB with 2,000 parts, which is over twice a real answer with 60 attributes and 300 groups. More is refused before it is read. If you are sent very many groups, ask for fewer.
- With `decryption`, the whole answer must be signed too, and not only the assertion. Ask the identity provider for both.
- A new sign-in ends the session this browser had.
- The person's id is a persistent NameID, or `idAttribute` such as `urn:oasis:names:tc:SAML:attribute:pairwise-id`. A NameID in email form, or an email attribute as `idAttribute`, is refused: an email can be given to someone else.

**When a certificate changes.** Theirs: give the old and new in `certificates`, then take the old one out. Yours: add the next one second in `signing.certificates`, wait until they have read your metadata, then swap both key and order. A `decryption` key has no overlap: agree a time.

**What the library leaves open (5.2).** It still takes a SHA-1 signature: ask for SHA-256. It does not refuse a wrong `Destination` on the outer answer. The signed `Recipient` inside the assertion names the same address, and this recipe requires it.

**Signing out.** `layer.visitor.signOut()` ends the session on this site only. The person stays signed in at the identity provider, so the next sign-in may ask for nothing. For single logout, set `logoutUrl` and `signing`, and send people out with a form that posts to `/sign-in/sign-out` instead. Unsigned logout messages are refused. A logout begun elsewhere ends all of that person's sessions here, within two seconds. Other sites may not answer, so never promise that people are signed out everywhere.

## Way 2: headers from the web server

A header is only text. If a visitor can send `x-sign-in-id` themselves, they can be anyone. So `createBehindProxy({ site, issuer, proxySecrets: [need('SIGN_IN_PROXY_SECRET')], sessions, cookies, over: limitCallers(clientOf), failedPage })` reads headers on one address, `/sign-in/proxy`, and only with a secret of at least 32 bytes that the proxy adds. Every other address ignores them. The proxy must do its part:

```apache
RequestHeader unset X-Sign-In-Proof early
RequestHeader unset X-Sign-In-Id early
<Location "/sign-in/proxy">
  AuthType shibboleth
  ShibRequestSetting requireSession true
  Require shib-session
  RequestHeader set X-Sign-In-Id "%{pairwise-id}e"
  RequestHeader set X-Sign-In-Proof "${SIGN_IN_PROXY_SECRET}"
</Location>
```

- Use `set`, never `add`: `set` replaces what the visitor sent. The secret only proves the proxy was there. If the proxy passes on a visitor's own header, the secret vouches for it.
- Leave `ShibUseHeaders` off, and read the environment as above. A visitor cannot send that.
- Let only the proxy reach your app: bind it to `127.0.0.1` or a private network.
- Try it: `curl -H 'X-Sign-In-Id: me' https://<your site>/sign-in/proxy` must end at the identity provider, and the same to your app's own port must be refused.
- Signing out here leaves the web server's own session. Send people on to `/Shibboleth.sso/Logout` after `layer.visitor.signOut()`, or they are signed in again with one press.
