# Sign in with OpenID Connect

For Microsoft Entra ID (Microsoft 365), Google, Okta, Auth0, Keycloak and any other provider that follows OpenID Connect. This is server code, and it becomes yours. The [gateway](../../docs/sign-in.md) keeps every token on the server and knows no provider by name.

## Set it up

1. Run `npm install openid-client@6` on your server. Copy `server/` into your server code.
2. Copy `providers/` into your definition, and point the import in `company-id.ts` at your `sign-in.ts`. Register it through the door, signed in as the owner. To use another name, change it in the card, the file names and `sign-in.ts`.
3. Give each API that takes the visitor's token `"session": { "source": "provider", "provider": "company-id" }`.
4. Set `SITE_ORIGIN`, `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` in your server's environment.
5. With the provider, register a web app with exactly `<SITE_ORIGIN>/sign-in/callback` as its redirect address, and `<SITE_ORIGIN>/` as its sign-out address.
6. Write a store over your own database: the three functions in `server/store.ts`. The one there is for development only.
7. Mount both:

```ts
const gateway = createGateway({ ...yours, adapters: { 'company-id': companyId }, maxAge });

if (gateway.owns(request.url)) return gateway.handle(request);
if (signIn.owns(request.url)) return signIn.handle(request);
```

## Use it in a page

- Sign in: link to `/sign-in/start?to=/orders`. `to` can only be on your site.
- Sign out: ask the gateway first, then leave the provider too.

```ts
try { await layer.visitor.signOut(); } finally { location.assign('/sign-in/leave'); }
```

- When a sign-in fails, the page named in `failed` opens with `?sign-in=` and one of `cancelled`, `refused`, `expired`, `failed` or `unavailable`.

## Who may sign in

By default, everyone your provider signs in. With Google, that is anyone with a Google account. Give `allow` to say who: `allow: claims => claims['hd'] === 'example.com'`. It is asked at sign-in only.

## Where providers differ

Set these in `sign-in.ts`. A provider not named here needs only its issuer address.

| Provider | What to set |
|---|---|
| Microsoft Entra ID | `issuer: 'https://login.microsoftonline.com/<tenant id>/v2.0'`. For your own API, `scope: 'openid offline_access api://<api id>/<scope>'`. Without an API's scope, the token is for Microsoft Graph and your API must refuse it |
| Entra, many organisations | `organizations` in place of the tenant id. `openid-client` checks each token against its own tenant. `allow` is required: check `claims['tid']` against the tenants you serve |
| Google | `scope: 'openid email'`, `parameters: { access_type: 'offline', prompt: 'consent' }`, `revoke: false`. Without the parameters there is no refresh token. Revoking would end the person's sign-in on every device, in every app of your Google project. Google has no sign-out address, so `/leave` only goes to your page. The token is for Google's own APIs |
| Okta | For your own API, the issuer of a custom authorization server, such as `https://<your org>/oauth2/default`. `leaveProvider: false`, since Okta's sign-out needs an ID token in the address. If the app is set to basic, `clientAuthentication: ClientSecretBasic(secret)` |
| Auth0 | `parameters: { audience: '<your API identifier>' }`, and "Allow Offline Access" on that API |
| Keycloak | `issuer: 'https://<host>/realms/<realm>'` |

## What it holds to

- Discovery, PKCE, state, nonce, signatures and token checks are all made by `openid-client`.
- An answer from the provider works once, and only in the browser that asked. Each sign-in makes a new session.
- A sign-in ends after `lasts` (12 hours), however often it is refreshed. One refresh runs at a time, across every copy of your server.
- If the provider or your store cannot answer, no one is signed out. If the provider refuses the refresh, they are.
- Sign-out ends the session here and revokes the refresh token where the provider can. An access token already given to an API lasts until it runs out.
- `/leave` puts no ID token in the address, so some providers ask the person to confirm.
- `/sign-in/start` is open to anyone and writes to your store. Give `over` the limit your other public routes have.

A person's subject is the issuer and the provider's `sub` together. If you change the provider, everyone is someone new.
