# 0060. The signed-in visitor, and a gateway that holds every token

**Status:** Accepted, 2026-12-15, by the maintainer. Built in #114. Adds to [0011](0011-one-doorway-to-the-backend.md), [0012](0012-state-slices-keys-and-owners.md), [0013](0013-just-in-time-activation.md) and [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md), and uses the owners of [0058](0058-a-project-has-owners-who-sign-in.md)
**Box:** State: API state and the state registry. The registry service: its gateway and the door

## Context

Some pages show the visitor's own data: their account, their orders, their team. Today every call goes from the page straight to its API, with headers the site gives (0035). For a visitor's data that would put a token in page code, where any script on the page can read it. Issue #114.

Most sites have no sign-in at all. Whatever is added must change nothing for them.

## Decision

1. **Every API has a session source, and the default is `none`.** It sits beside 0035's headers in `contract/apis.json`:

   | Source | Where the token comes from | Used for |
   |---|---|---|
   | `none` (default) | Nowhere. The call goes as today | Public data |
   | `site-token` | One token of the site's, `token: { "$secret": "..." }` | A content service read with the site's own key |
   | `visitor-session` | The visitor's session cookie, passed on, or swapped by the site's `visitor` adapter | The site's own backend |
   | `provider` | An adapter named in `providers/<name>.json`, which turns the session into the backend's token | A sign-in service |

   **No effect on a public site.** With no session source and no `needs: "signed-in"`, calls go exactly as before: no gateway hop, no cookie, no new request, the same bytes on the page. No `visitor` slice joins the store. A test pins every sample page's requests and HTML against `main`. A site moves a token to the registry's gateway only when it names `site-token` itself.

2. **Only the gateway sees a token.** A call to an API with a session source goes to the gateway by its call name (`POST <gateway>/call/<name>`), never to the API. The gateway adds the token on the server. The browser holds only an `HttpOnly; Secure; SameSite=Lax` cookie, `__Host-ir-session` by default, which page code cannot read. A site may rename it, but the name must start with `__Host-`, and a renewed cookie keeps the site's `maxAge`. No token is ever in the definition (IR641), in state, in storage, or in any answer.

3. **The gateway runs in both places.** A site's own server mounts `@inregister/gateway` (a plain `Request` to `Response` function): this is the default, and the only place a visitor's session is handled. The registry also has one, for `site-token` only. It forwards only calls the definition names, only `GET`, only to that API's own `https` address, rate-limited per caller, with no cookie. Any other call, any other method and any name it does not know all get the very same 404 as a project that is not there. A token works only for the project that set it and is never shown back. Any writer may set a token; only the project's owner or the maintainer may set the address it goes to, or take every value away at once (0058).

   **A token is bound to every call that uses it.** When it is set, the registry notes each API card that uses it and every call card to that API, whole, every key kept (a stray key beside a reference too), with each setting's value noted beside its name and a secret by its name only. Only words and the shape of the answer are left out (`purpose`, `returns`, `fresh`, `changes`), because the gateway never reads them to make a request; `takes`, `wait` and every other field are bound. A test watches every field the gateway reads and fails if one is left out. Any change to what is bound clears the token. We chose this over making site-token calls owner-only: a writer can still add and change calls, as everywhere else, but a writer never sees the token, so a writer who points a call at something new must ask for the token to be given again. A writer cannot quietly widen what a token reads. An address that is, or resolves to, a private, loopback, link-local or metadata address is refused when it is set and again on every call, and the connection is pinned to the address that was checked. Every way IPv6 can carry an IPv4 address is unwrapped and checked (mapped, translated `::ffff:0:0/96`, compatible, 6to4, Teredo, NAT64, ISATAP). The lookup counts against the call's wait. The pinned request always says the API's own `Host`.

4. **Refresh once, then sign out, keeping the visitor's work.** When the API refuses a token (401), the gateway asks the adapter to refresh once and tries once more. If that fails, the gateway ends the session and answers 401. Calls refused at the same moment share one refresh while it runs. A request that was not waiting on that refresh is never given what it renewed to, so whoever holds a copied old session cannot pick up the new one. For a few seconds the gateway keeps only a mark that the old session was rotated, never its new value. A 401 for it in that time answers `409` with `{ "error": "retry" }` and `ir-retry: once`: nothing is refreshed or ended again, and the generated client sends the call once more, with the cookie the refresh set. A second refusal signs out as before. The mark goes at sign-out and with `forget(session)`. A caller that sends its session as a bearer, not a cookie, is never refreshed: it is told its session ran out (`{ "error": "expired" }`) and renews it itself. The page shows the sign-in step (`signIn` in `inregister.json`) in place of the page, and the layer never retries, so a refusal can never loop. What the visitor typed is kept in memory and given back only when the same visitor signs in again (the gateway's opaque subject, a keyed hash, matches) and only for 15 minutes. A password, a hidden value or a one-time code is never kept. The subject is a keyed hash of what the adapter says, or, for an adapter with no `subject`, of a random id the gateway keeps for each session and carries over its refresh, with a key of at least 32 bytes, so it cannot be turned back into who the visitor is. Every script on the site's pages can read it, so it is never used as proof of anything.

5. **Sign-out clears everything that was the visitor's.** The session, every cached answer of a visitor call, and every slice marked `visitor: true`, in memory, in storage and in other tabs. A check that says someone is signed in but gives no subject is never taken for the same visitor. Kept visitor slices carry the subject of the visitor who kept them: on the first check, they are forgotten unless the gateway names that same subject, so a second visitor on the same browser never sees the first one's. Public content stays. A call still on its way when the visitor signs out sets nothing when it lands, and while no one is signed in, no visitor call is made and no visitor slice can be written by any path.

6. **`needs: "signed-in"` is held at both ends.** The page drawer does not draw such a page, or make its calls, until the visitor is signed in. The gateway refuses its calls without a session it can check. A pass-through session is never proof of sign-in.

7. **Adapters are registered by name, through the door, owner-only, in a fixed shape.** A provider card has `name`, `kind: "provider"`, `purpose` and `targets.server`. Its code exports exactly `token`, `refresh` and `signOut`, and may export `subject`. Only the maintainer, or on a project one of its owners, may add one or change its code (IR653). Its code sits beside its card (IR654).

   **A session goes only to the adapter that issued it.** The cookie names the adapter (`<adapter>~<session>`). An unnamed session goes to the one adapter that can check sessions; with more than one, it goes to none: the gateway says so in its log when it starts, and again when such a sign-out can end no session. No provider may be named `visitor`, the name the site's own adapter has in the cookie (IR650). Sign-out ends the session at that adapter only. A session passed through as it is (`visitor-session` with no adapter) needs the site's `endSession` hook, or the gateway does not start, because nothing else could end it.

8. **The gateway sends only what it should.** Headers are an allowlist (IR655): `accept`, `accept-language`, `authorization`, `content-type`, `if-none-match`, `if-modified-since`, `user-agent`, and `x-` names the API card lists that are not read as the host, the address, the client or the method (such as `x-forwarded-*`, `x-original-url` or `x-http-method-override`). A list of what is refused would always miss one. The check refuses any other at the door, and every gateway strips any other that reaches it, with the token if it was in one. A site-token call only reads (`GET`, IR656) on every gateway, since anyone who reaches the gateway can make it. A site's gateway answers plain `http` only to this machine.

9. **Every route has a limit per caller, and every wait ends.** A site's gateway counts `/session`, `/sign-out` and every call against the caller, after the same-site check, so another site cannot spend a visitor's share. The count is a fixed one-minute window, and nothing is counted once a caller is over, so each request costs a few steps however much is sent. An IPv6 caller is its /64. The caller is the address the server's socket saw, given as `clientOf`: a header a caller sends can be forged, so the gateway never keys on one by default, never puts every caller in one share, and does not start without `clientOf` or the site's own `over`. A body is cut off when it is too large or too slow (408). An adapter's answer about a session is kept at most two seconds, dropped when the API answers 401 or 403, and the site can drop it at once with `gateway.forget(session)` when its backend revokes one. A refused origin (by its host only) and every 401 (by call name and why) are logged; the session never is.

### Per source

| Source | Refresh | Sign-out | `needs: "signed-in"` |
|---|---|---|---|
| `none` | Never | Not affected | Cannot satisfy it (IR647) |
| `site-token` | Never; a 401 is the API's own error (502), not a sign-out | Not affected | Cannot satisfy it (IR647) |
| `visitor-session` | The site's `visitor` adapter's `refresh`, once | Cache and visitor slices cleared, cookie cleared | Satisfied when the adapter checks the session |
| `provider` | The provider's `refresh`, once | Also ends the session at the provider | Satisfied when the provider checks the session |

### Rules

IR640 a session that is not well formed; IR641 a token typed into the definition; IR642 `site-token` without a secret, or a token or provider on the wrong source; IR643 a provider that is not registered; IR644 a `needs` that is not `signed-in`; IR645 a signed-in page with no `signIn` step; IR646 a `signIn` that is not a public page; IR647 a signed-in page reads a public call; IR648 (warning) a public page reads a visitor call; IR649 a provider card or code not of the fixed shape; IR650 the name `visitor` taken by an owner, a slice or a provider; IR651 a `visitor` mark that is not yes or no; IR652 a signed-in page and no API takes a visitor's session; IR653 only the owner registers an adapter; IR654 an adapter's code not beside its card; IR655 a header that is not on the allowlist, on an API, a call or a session; IR656 a call to a `site-token` API that does more than read; IR657 a setting or a secret named anywhere but an API's `base`, its session's `token`, a header's value or a call's fixed value. A reference with any key but its name and `prefix` is refused where it is filled in (IR632 to IR634, IR642).

## Consequences

- A site with sign-in runs a server, for its own gateway. A static site can still read a content service with the registry's gateway.
- The `visitor` slice says only where the visitor is (`unknown`, `signed-in`, `signed-out`, `expired`). Who they are is the backend's to say, through a call.
- Visitor slices are not read back from storage before the gateway says someone is signed in.

**Not decided here:** where the registry's gateway keeps tokens beyond memory. Today they are held in the process only, so a registry that starts again has none until they are set again.
