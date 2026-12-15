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

2. **Only the gateway sees a token.** A call to an API with a session source goes to the gateway by its call name (`POST <gateway>/call/<name>`), never to the API. The gateway adds the token on the server. The browser holds only an `HttpOnly; Secure; SameSite=Lax` cookie, `__Host-ir-session` by default, which page code cannot read. No token is ever in the definition (IR641), in state, in storage, or in any answer.

3. **The gateway runs in both places.** A site's own server mounts `@inregister/gateway` (a plain `Request` to `Response` function): this is the default, and the only place a visitor's session is handled. The registry also has one, for `site-token` only. It forwards only calls the definition names, only `GET`, only to that API's own `https` address, rate-limited per caller, with no cookie. A token works only for the project that set it, is bound to the address it was set for, and is never shown back. Any writer may set a token; only the project's owner or the maintainer may set the address it goes to (0058). An address that is, or resolves to, a private, loopback, link-local or metadata address is refused when it is set and again on every call, and the connection is pinned to the address that was checked.

4. **Refresh once, then sign out, keeping the visitor's work.** When the API refuses a token (401), the gateway asks the adapter to refresh once and tries once more. If that fails, the gateway ends the session and answers 401. The page shows the sign-in step (`signIn` in `inregister.json`) in place of the page, and the layer never retries, so a refusal can never loop. What the visitor typed is kept in memory and given back only when the same visitor signs in again (the gateway's opaque subject, a keyed hash, matches) and only for 15 minutes.

5. **Sign-out clears everything that was the visitor's.** The session, every cached answer of a visitor call, and every slice marked `visitor: true`, in memory, in storage and in other tabs. Public content stays. A call still on its way when the visitor signs out sets nothing when it lands, and while no one is signed in, no visitor call is made and no visitor slice can be written by any path.

6. **`needs: "signed-in"` is held at both ends.** The page drawer does not draw such a page, or make its calls, until the visitor is signed in. The gateway refuses its calls without a session it can check. A pass-through session is never proof of sign-in.

7. **Adapters are registered by name, through the door, owner-only, in a fixed shape.** A provider card has `name`, `kind: "provider"`, `purpose` and `targets.server`. Its code exports exactly `token`, `refresh` and `signOut`, and may export `subject`. Only the maintainer, or on a project one of its owners, may add one or change its code (IR653). Its code sits beside its card (IR654).

### Per source

| Source | Refresh | Sign-out | `needs: "signed-in"` |
|---|---|---|---|
| `none` | Never | Not affected | Cannot satisfy it (IR647) |
| `site-token` | Never; a 401 is the API's own error (502), not a sign-out | Not affected | Cannot satisfy it (IR647) |
| `visitor-session` | The site's `visitor` adapter's `refresh`, once | Cache and visitor slices cleared, cookie cleared | Satisfied when the adapter checks the session |
| `provider` | The provider's `refresh`, once | Also ends the session at the provider | Satisfied when the provider checks the session |

### Rules

IR640 a session that is not well formed; IR641 a token typed into the definition; IR642 `site-token` without a secret, or a token or provider on the wrong source; IR643 a provider that is not registered; IR644 a `needs` that is not `signed-in`; IR645 a signed-in page with no `signIn` step; IR646 a `signIn` that is not a public page; IR647 a signed-in page reads a public call; IR648 (warning) a public page reads a visitor call; IR649 a provider card or code not of the fixed shape; IR650 the name `visitor` taken by an owner or slice; IR651 a `visitor` mark that is not yes or no; IR652 a signed-in page and no API takes a visitor's session; IR653 only the owner registers an adapter; IR654 an adapter's code not beside its card.

## Consequences

- A site with sign-in runs a server, for its own gateway. A static site can still read a content service with the registry's gateway.
- The `visitor` slice says only where the visitor is (`unknown`, `signed-in`, `signed-out`, `expired`). Who they are is the backend's to say, through a call.
- Visitor slices are not read back from storage before the gateway says someone is signed in.

**Not decided here:** where the registry's gateway keeps tokens beyond memory. Today they are held in the process only, so a registry that starts again has none until they are set again.
