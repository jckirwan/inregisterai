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

A release carries the gateway as its own entry, `@inregister/release/gateway` (`web/gateway.js`, with `web/gateway.cjs` and types beside it). It is for Node, on your server. It is in no browser entry: importing `@inregister/release` or `@inregister/release/core` in a page never brings it, and no block or drawer imports it. The package marks `./gateway` with `browser: null`, so a bundler building for a browser finds no such entry. That guard does not apply when your bundler sets its own conditions, when server output that holds the gateway is shipped to a page, or when you import a file by its deep path. So import it only from server code, and never from anything a page loads, because it holds your tokens and every visitor's session. The registry's own mode (`only`) is not in the release: `createGateway` has no such option and throws if you give one.

```ts
import { createGateway } from '@inregister/release/gateway';
import { GATEWAY_CONTRACT } from './generated/contract/gateway.ts';
import * as companyId from './providers/company-id.ts';

// Stop the server at start when a value is missing, rather than send a call with an empty token.
const need = (name: string): string => process.env[name] || (() => { throw new Error(`${name} is not set.`); })();

const gateway = createGateway({
  contract: GATEWAY_CONTRACT,
  settings: { 'account.url': need('ACCOUNT_URL'), 'orders.url': need('ORDERS_URL') },
  secrets: { 'cms.token': need('CMS_TOKEN') },
  adapters: { 'company-id': companyId },
  // Who each caller is, for the limit on every route: the address your server's socket saw. Never one shared name:
  // a request whose address you cannot read should be refused by your server before it reaches the gateway.
  clientOf: request => (server.requestIP(request) as { address: string }).address,
  subjectKey: need('SUBJECT_KEY'), // at least 32 bytes
});

// In any server that speaks Request and Response:
if (gateway.owns(request.url)) return gateway.handle(request);
```

It answers under `/ir-gateway`: `POST /call/<name>`, `GET /session` and `POST /sign-out`, and `POST /stream/<name>` when you give it `streams`. The visitor's session is an `HttpOnly; Secure; SameSite=Lax` cookie, `__Host-ir-session`, which page code cannot read. Your own sign-in sets it with `sessionCookie(session, { adapter: 'company-id' })`, so the gateway gives the session only to the adapter that issued it. A cookie you rename must still start with `__Host-`. Give `maxAge` (seconds) if your cookie has one: a renewed cookie keeps it.

### What the gateway asks of you

- **`clientOf`, or your own `over`.** Every route, `/session` and `/sign-out` too, is limited to `DEFAULT_CALLS_A_MINUTE` (300) a minute per caller, counted in a fixed one-minute window. An IPv6 caller is its /64, so it cannot take a new share for each address. Once a caller is over, nothing more is counted, so the limit costs the same few steps however much a caller sends. The gateway never trusts `X-Forwarded-For` or any header a caller sends, and never puts every caller in one share, so it does not start without one of these. Behind your own proxy, give the entry that proxy adds.
- **The same limit on your own sign-in.** `limitCallers(clientOf)` gives that count as a function, for the `over` of a sign-in recipe or a route of your own.
- **`endSession`, when a session is passed through as it is.** An API with `visitor-session` and no adapter sends your own session to your backend. Only you can end it, so the gateway does not start until you give `endSession(session)`, which sign-out calls.
- **`subjectKey` of at least 32 bytes**, kept the same across restarts, if you want the same visitor to get their typed work back. The subject is a keyed hash, not who they are, but every script on your pages can read it: never use it as proof. With no `subject` in the adapter, the gateway gives a random id for each session instead, kept across its refresh, so the page can still tell one sign-in from the next. That id lives in one server process. **If your site runs several copies of its server, give the adapter a `subject()`**: otherwise a request that lands on another copy gets another id, and the page forgets the visitor's kept work (it fails safe). The gateway warns at start about this; with one copy, set `singleCopy: true`.
- **`gateway.forget(session)`** when your backend revokes a session. The gateway keeps an adapter's answer at most two seconds, and drops it as soon as the API answers 401 or 403. Calls of that session still on their way are given to no one.
- **Secrets that are set.** The gateway does not start with an empty secret (`""`), which would send `Bearer ` and look like a refused token. Read them as above, so a missing one stops the server at start.
- **`https` addresses.** Plain `http` works only to this machine (`localhost`, `127.0.0.1`, `::1`), for trying the gateway out.

### What it sends

Only headers about what is asked: `accept`, `accept-language`, `authorization`, `content-type`, `if-none-match`, `if-modified-since`, `user-agent`, and `x-` names your API card lists. A name that says where the request goes, how it is framed, who the client is or which method it is (`Host`, `Content-Length`, `Cookie`, `X-Forwarded-*`, `X-Original-URL`, `X-HTTP-Method-Override` and the like) is refused by the check (IR655) and taken away by the gateway if it reaches it. A call to a `site-token` API only reads (`GET`, IR656): anyone who can reach your gateway can make it.

A call stays under its API's address. A path with a `.` or `..` step in it, also one written with `%2F` or a backslash, is refused with 400. A plain `/` inside an id is sent as `%2F`.

The gateway passes an API's response body on as the API sent it, so an API that echoes its own token shows it to that visitor. It drops the API's headers and cookies.

It logs a refused origin by its host only, and each 401 by call name and why. It never logs a session.

### Files through the gateway

A call that takes [files](definition-format.md#sending-files) may go through the gateway when its API takes a visitor's session ([0158](decisions/0158-a-call-may-send-files.md)). The gateway reads no file until it knows the session, and holds the files in memory until the API has answered. These are the limits, and `files` changes them:

```ts
createGateway({ contract: GATEWAY_CONTRACT, files: { most: 10 * 1024 * 1024, wait: 60_000, atOnce: 16 } /* and the rest */ });
```

- `most`: bytes in one call, its files and its input together. More is answered 413.
- `wait`: milliseconds for them to arrive. Longer is answered 408.
- `atOnce`: calls with files at one time in this copy of the server. One more is answered 503.

Your server or host may have a smaller limit of its own for a request. A call's `wait` is the time the API has to answer once the gateway has the files, so give a slow one up to 15000.

### A live answer through the gateway

A call whose token the gateway adds may stay live too ([0159](decisions/0159-the-gateway-may-hold-a-calls-stream.md)). Your gateway holds the backend's stream, so the token stays on your server. Say how to open it, by the call's name:

```ts
import { createGateway, eventsOf } from '@inregister/release/gateway';

createGateway({
  ...options,
  streams: {
    'orders.mine': async function* (send, { url, signal }) {
      // `send` adds the token. `eventsOf` reads server-sent events.
      for await (const event of eventsOf(await send(`${url}/live`, { signal }))) yield { next: JSON.parse(event.data) };
    },
  },
});
```

Then name the same calls where the page makes its layer:

```ts
import { createContractLayer, gatewayStreams } from '@inregister/release/core';

createContractLayer({ client, ...contract, live: gatewayStreams('/ir-gateway', ['orders.mine']) });
```

- `{ next: answer }` is the whole new answer. `{ changed: true }` has the page ask the call again.
- It ends at sign-out, when the session is renewed or no longer good, and after five minutes. The page then opens another, if there is still a visitor, and asks the call once for what it missed.
- `streaming` changes the limits: `each` (8 for a visitor), `atOnce` (1000), `recheck` (how often the session is asked about, 30 seconds) and `life` (5 minutes).
- It needs a server that stays up, and that passes an answer on as it comes. On one that runs for each request only, leave it out and use `changes`.
- Serve the site over HTTP/2 or later. Over HTTP/1.1 a browser has six connections to one address in all its tabs, so a page holds 3 streams at most.
- A gateway on another origin needs `gatewayStreams(url, names, { credentials: 'include' })`.
- The API needs an adapter that can say a session is not real. One whose session is passed through as it is takes no stream, and neither does the registry's gateway.

## A page that needs a visitor

```json
{ "name": "account-page", "level": "page", "needs": "signed-in", "data": { "me": { "call": "account.me" } } }
```

Name the page shown in its place in `inregister.json`: `"signIn": "login-page"`. Until the visitor is signed in, `ir-page` draws that step and makes none of the page's calls, and the gateway refuses them too. After your sign-in sets the cookie, call `layer.visitor.check()`.

Read `@state.visitor.status` to know where the visitor is: `unknown`, `signed-in`, `signed-out` or `expired`. It holds nothing else about them.

## When a session runs out

The gateway refreshes once and tries again. Calls refused at the same moment share that one refresh. A call that was already on its way with the old session, and is refused just after, is told to try again (`409`, `ir-retry: once`). The generated client sends it once more with the new cookie; it is never handed the new session. Each retry is logged. An old session shown three times after it was renewed is taken as stolen, ended at the adapter, and refused. If the refresh gives no new session, the visitor is signed out, the sign-in step shows, and what they typed is kept for 15 minutes, for the same visitor only. A password, a hidden value or a one-time code is never kept. Give your adapter a `subject` so the gateway can tell it is them.

A caller that sends its session as `Authorization: Bearer` (with `bearer: true`) is not a browser: it is never refreshed, and is told `{ "error": "expired" }` so it can renew the session itself.

If your site runs several copies, give your adapter `justRenewed(session)`: was this session replaced a moment ago, by any copy? A late call with the old cookie is then told to try again on every copy.

**Give a new session at each sign-in.** A session signed out is never honoured again by the gateway that signed it out, so a sign-in that hands back the same text is refused. A new one also stops session fixation. This holds for your own sign-in and for `endSession` too.

## When your adapter cannot tell

Answer `undefined` for a session that does not exist. Throw when you cannot tell, such as when your database is down. The gateway then answers 503, keeps the cookie and ends nothing, and the page treats it as no answer ([0075](decisions/0075-a-sign-in-that-cannot-tell-says-so.md)).

No answer is not an answer. A timeout, a network error, or any error from `/session` but 401 signs no one out and removes nothing kept, and the page asks again, waiting longer each time. `layer.visitor.check()` means someone may have just signed in, so with no answer the visitor shown until then is taken off the page, as `unknown`. If you only ask to look again, call `layer.visitor.check({ routine: true })`, which keeps them shown. A sign-in in another tab takes anyone else off this one at once; the same visitor stays. When one tab finds that the visitor changed, or that no one is signed in, the other tabs hear it.

When a visitor leaves, `ir-page` takes off what it drew for them, and what they began stops: calls are aborted, and later steps of an action are not run. While your own `check()` is unanswered, visitor calls and actions wait for it. A page brought back from the back-forward cache asks again, and so does a tab looked at again where there is no `BroadcastChannel`. At first load, after 5 seconds with no answer the page may show the sign-in step: nothing kept is forgotten or shown, and it keeps asking, so a slow server ends on the right page without a reload. Only a real answer, `signedIn: false` or a 401, signs out and forgets.

## Sign-out

`layer.visitor.signOut()` first forgets the visitor here and in your other tabs, then ends the session at the adapter that issued it, clears the cookie, and forgets every answer of a visitor call and every slice marked `"visitor": true`, in every tab. It also forgets every answer asked with any input, since the input may have held their value: those still on screen are asked again. Public answers asked with no input stay. The same happens when someone else signs in.

If your adapter throws, this browser is still signed out, but the session may still be live. `signOut()` rejects and the gateway logs it. Revoke the session where it was made.

A kept slice marked `"visitor": true` is shown after a reload only once the gateway confirms the same visitor. Until then it holds its starting value. An action that writes a visitor's slice, or makes a visitor's call, asked before then, waits for the answer. It fails with a reason when no visitor is confirmed within 5 seconds. Signed out, it fails whole, also when it writes public fields too.

Once a visitor is confirmed, a press on a block works its binds out again, so "add" adds to the kept list; what was typed or ticked stays as it was. It fails and asks to try again when the block is gone, or when the event carries a list and what the block shows has changed. `layer.run` with values you worked out yourself fails the same way in a site with a visitor slice, unless you give `again: () => args`. With no args it runs.

Kept slices marked `"visitor": true` have the subject of their visitor beside them, in each storage area: one for `keep: "tab"`, one for `keep: "browser"`. A slice is read, or written, only when its own area names the confirmed visitor. Data kept before there was a marker per area is removed. When someone else signs in on the same browser, or the gateway gives no subject, they are forgotten before any page reads them.

## What holds a visitor's value is marked

A slice that can be given a visitor's value must say `"visitor": true`, or the check refuses it (IR670). Their value is what a visitor's call answers, what a marked slice holds, and what a call asked with either answers. The check follows it through `sets`, `runs`, event args, local values, raises and the fields sent with a call. A marked slice is kept for one visitor, emptied when they leave, and may not have an `address`. Words typed on a page that needs a signed-in visitor, or typed for a visitor's call, are theirs too: any slice they reach is marked. A switch or a pick is not typing. A mark needs an API with a visitor's session, or nothing is ever cleared (IR671). For a list of their own that is searched and paged, see [a signed-in person's own list](paged-lists.md#a-signed-in-persons-own-list).

This covers the definition. A value your own code copies out of a slice or an answer, into its own storage or an unmarked slice, is yours to clear.

## An adapter

A provider is a card, `providers/company-id.json`, and its code beside it, registered through the door by the maintainer or a project's owner (IR653):

```json
{ "name": "company-id", "kind": "provider", "purpose": "Signs a visitor in with our sign-in service.", "targets": { "server": "company-id.ts" } }
```

The code exports exactly `token(session)`, `refresh(session)` and `signOut(session)`, each answering a promise, and may export `subject(session)` and `justRenewed(session)` (IR649).

## Sign-in recipes

A site keeps its own sign-in provider. Two [recipes](recipes.md#api-and-sign-in-recipes) are server code a site copies and owns:

| Recipe | For |
|---|---|
| [`sign-in-oidc`](../recipes/sign-in-oidc/README.md) | OpenID Connect: Microsoft 365 (Entra ID), Google, Okta, Auth0, Keycloak |
| [`sign-in-saml`](../recipes/sign-in-saml/README.md) | SAML 2.0, such as Shibboleth |

Both are tested against stand-in providers and against Keycloak, a real one ([how](sign-in-providers.md)). No one has run them against Entra ID, Google, Okta, Auth0 or Shibboleth here, so try yours before you rely on it: `bun run sign-in` does that too. Give each sign-in route a limit with `limitCallers`, which the gateway exports.

## No server: the registry's gateway

A static site can still read an API with its own key. Name `site-token` on that API, then set the token on the registry:

```sh
curl -X PUT https://<registry>/gateway/tokens -H "Authorization: Bearer <owner sign-in>" \
  -H "content-type: application/json" -d '{ "settings": { "cms.url": "https://cms.example.com" } }'
curl -X PUT https://<registry>/gateway/tokens -H "Authorization: Bearer <write key>" \
  -H "content-type: application/json" -d '{ "secrets": { "cms.token": "<the token>" } }'
```

Only the project's owner or the maintainer sets the address, or takes every value away with `DELETE`; any writer sets the token. An address is set for the APIs that read it at that time. An API that reads it later is sent nothing until the owner sets the address again, and the others keep working. The registry forwards only named `GET` calls of `site-token` APIs to that address, from any site, at most 120 a minute from one caller. Any other call or method gets the same 404 as a project that is not there. It never shows a token back.

A token may have an end. Give `"expires"` beside it, a time with its zone, such as `"2027-01-31T00:00:00Z"`. It is for the tokens in that request. After it, the token is not sent, and is forgotten.

The registry holds tokens in memory, so set them again after it restarts. To keep them, give the registry `INREGISTER_TOKEN_KEY` and a database: it then keeps them there, sealed with your key ([the gateway's tokens](registry.md#the-gateways-tokens)). If an answer is 503, the change is made but could not be saved. Send it again.

A token is bound to everything that uses it: the whole API card and every call card to that API (method, path, what it takes, fixed values, headers, wait), with each setting's value. Only a call's words and the shape of its answer are left out. Change any of it, and the token is cleared and must be given again. The registry's gateway never handles a visitor's session.
