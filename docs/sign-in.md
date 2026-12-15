# Sign-in and the gateway

How a site shows a visitor their own data without a token ever reaching the page. The reasons are in record [0060](decisions/0060-the-signed-in-visitor-and-the-gateway.md).

## A public site does nothing

Every API's session source is `none` unless you say otherwise. With no session source and no page that needs a signed-in visitor, nothing changes: calls go straight to their API as before, with no gateway, no cookie and no new request. Stop reading here if your site has no sign-in and no secret key.

## The four sources

Give an API a `session` in `contract/apis.json`, beside its headers:

```json
{
  "cms": { "purpose": "Our content.", "base": { "$setting": "cms.url" }, "session": { "source": "site-token", "token": { "$secret": "cms.token" } } },
  "account": { "purpose": "Our own backend.", "base": { "$setting": "account.url" }, "session": { "source": "visitor-session" } },
  "orders": { "purpose": "Orders, behind our sign-in service.", "base": { "$setting": "orders.url" }, "session": { "source": "provider", "provider": "company-id" } }
}
```

| Source | Use it when |
|---|---|
| `none` | The API is public. Leave `session` out |
| `site-token` | You read the API with one key of your own, such as a content service |
| `visitor-session` | Your own backend reads the visitor's session cookie |
| `provider` | A sign-in service turns the session into a token, through an adapter |

A call to an API with a source goes to the gateway by its name. The generated client does this for you. Never type a token into the definition: the check refuses it (IR641).

## Mount the gateway on your server

```ts
import { createGateway } from '@inregister/gateway';
import { GATEWAY_CONTRACT } from './generated/contract/gateway.ts';
import * as companyId from './providers/company-id.ts';

const gateway = createGateway({
  contract: GATEWAY_CONTRACT,
  settings: { 'account.url': process.env.ACCOUNT_URL ?? '', 'orders.url': process.env.ORDERS_URL ?? '' },
  secrets: { 'cms.token': process.env.CMS_TOKEN ?? '' },
  adapters: { 'company-id': companyId },
});

// In any server that speaks Request and Response:
if (gateway.owns(request.url)) return gateway.handle(request);
```

It answers under `/ir-gateway`: `POST /call/<name>`, `GET /session` and `POST /sign-out`. The visitor's session is an `HttpOnly; Secure; SameSite=Lax` cookie, `__Host-ir-session`, which page code cannot read. Your own sign-in sets it.

## A page that needs a visitor

```json
{ "name": "account-page", "level": "page", "needs": "signed-in", "data": { "me": { "call": "account.me" } } }
```

Name the page shown in its place in `inregister.json`: `"signIn": "login-page"`. Until the visitor is signed in, `ir-page` draws that step and makes none of the page's calls, and the gateway refuses them too. After your sign-in sets the cookie, call `layer.visitor.check()`.

Read `@state.visitor.status` to know where the visitor is: `unknown`, `signed-in`, `signed-out` or `expired`. It holds nothing else about them.

## When a session runs out

The gateway refreshes once and tries again. If that fails, the visitor is signed out, the sign-in step shows, and what they typed is kept for 15 minutes, for the same visitor only. Give your adapter a `subject` so the gateway can tell it is them.

## Sign-out

`layer.visitor.signOut()` ends the session, clears the cookie, and forgets every answer of a visitor call and every slice marked `"visitor": true`, in every tab. Public answers stay.

## An adapter

A provider is a card, `providers/company-id.json`, and its code beside it, registered through the door by the maintainer or a project's owner (IR653):

```json
{ "name": "company-id", "kind": "provider", "purpose": "Signs a visitor in with our sign-in service.", "targets": { "server": "company-id.ts" } }
```

The code exports exactly `token(session)`, `refresh(session)` and `signOut(session)`, each answering a promise, and may export `subject(session)` (IR649).

## No server: the registry's gateway

A static site can still read an API with its own key. Name `site-token` on that API, then set the token on the registry:

```sh
curl -X PUT https://<registry>/gateway/tokens -H "Authorization: Bearer <owner sign-in>" \
  -H "content-type: application/json" -d '{ "settings": { "cms.url": "https://cms.example.com" } }'
curl -X PUT https://<registry>/gateway/tokens -H "Authorization: Bearer <write key>" \
  -H "content-type: application/json" -d '{ "secrets": { "cms.token": "<the token>" } }'
```

Only the project's owner or the maintainer sets the address; any writer sets the token. The registry forwards only named reads to that address, from any site, at most 120 a minute from one caller. It never shows a token back, and a token is cleared when its address changes. The registry's gateway never handles a visitor's session.
