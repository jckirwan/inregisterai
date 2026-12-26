# 0096. Ways to call an API are recipes that register into the contract

**Status:** Accepted, 2026-12-25, with the merge of #377. Adds to [0011](0011-one-doorway-to-the-backend.md), [0023](0023-state-pieces-tiers-file-and-one-api-cache.md), [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md), [0060](0060-the-signed-in-visitor-and-the-gateway.md) and [0062](0062-the-product-ships-atoms-and-recipes.md). Issues [#237](https://github.com/jckirwan/inregisterai/issues/237) and [#90](https://github.com/jckirwan/inregisterai/issues/90)
**Box:** State: API, the gateway, the signed-in visitor. The registry service: MCP

## Context

0011 says the contract supports any API technology, REST first. A site that moves over already has a way to call its backend: Redux Toolkit, GraphQL, its own functions. Today it must write each call again as REST, or leave the contract. Building GraphQL and each library into the product would tie the contract to them, and each brings a cache of its own, which 0023 took out once already.

## Decision

1. **Tools register into the contract, never the other way round.** The contract keeps the names, the shapes and the one cache. A tool registers as a **connector**: a function that is given one call and gives back the parsed answer. It keeps no answer.
2. **A site gives connectors when it makes the client:** `connector` for the app's own backend, `connectors` by the names in `contract/apis.json`. With neither, every request is the same bytes as before. A name the contract does not have is refused.
3. **Each way is a recipe,** `recipes/api-<name>/`, with `"kind": "api"`. The product ships no API library. The site puts the recipe's code in its own code, and the registry never runs it. One shared test, `proveConnector`, holds every recipe to the same list.
4. **A refusal is an error with a numeric `status`.** The client makes it the same `ApiError` as ever, with what was thrown as its `cause`. The product draws nothing from the cause.
5. **A call may name only its API and whether it reads:** `"backend": { "api": "shop", "reads": true }`. It is for a call whose method and path say nothing, such as a GraphQL one, where a read is sent by POST too. `reads` stands where `GET` stands for a REST call: only a call that reads may have `changes`, be named in `invalidates`, or use a site's own token. A call has a method and a path, or `reads`, never both (IR673). The GraphQL document stays in the site's connector, found by the call's name.
6. **A token the gateway adds lives only in the gateway.** This holds for an API with a session source. It takes no connector in the browser. Its connector is given to the site's own gateway, and what 0060 promises is held by the gateway and not left to the connector:
   - The connector is handed a `send` in place of `fetch`. The gateway adds the token and the secret headers inside `send`, so the connector never sees them, and nothing sent another way carries them.
   - `send` goes only under the API's own address, to no path with a `.` or `..` step once it is decoded, follows no redirect, sends only allowed headers, and uses only the card's method. A call with no method may use `GET` or `POST`.
   - A `site-token` call sends only `GET`, whatever the card says. GraphQL over HTTP allows no mutation by `GET`, so 0060's "only reads" still holds on the wire.
   - A connector is made anew for each call, so a tool's own cache cannot give one visitor another's answer.
   - The call ends at its `wait`, and `send` works no longer. Nor does it once the visitor has signed out, also when their session was renewed meanwhile. Only a refusal's status is read from an error, and its words go nowhere. A 401 is refreshed once, as before.
   - **The registry's own gateway takes no connectors.** It runs no code of a site, and a call that names only its API gets the same 404 as one that is not there.
7. **A success with no body is `{}`,** in the client and in the gateway, and is held to what the call `returns`. An action that promised more than that fails and sets nothing.
8. **A recipe may be code a site owns.** This widens [0062](0062-the-product-ships-atoms-and-recipes.md), where a recipe is a definition a site registers. It covers `"kind": "api"` and `"kind": "sign-in"`, which is code for the site's server. Each is a `recipe.json`, a README and its files. `find` lists them, `get` gives each file as text with where to put it, and `register` refuses one sent as a card. The registry never runs, imports or registers them.

**The exception to 6, while moving over.** A call to an API with no session source is sent from the page. A connector there may add the site's own token or cookie, as the site did before. Its answers are not marked as the visitor's, so sign-out does not clear them. Give the API a session source to end this.

## Consequences

- A call routed to a tool's own endpoint uses the address written in that tool. For the app's own backend, the check then compares `contract/backend.json` with an address nobody sends. A call with no method and path, such as a GraphQL one, has no address to compare. Only `returns`, checked at run time on what is read, catches a change there.
- A code recipe promises this much. It is tested against the major versions it names. A fix is noted in the changelog. A file a site has copied is not updated for it. A new one needs a named box and a need.
- A site moves call by call, with both ways running side by side, and pages never know which is used.
- `reads` is the site's word. The check cannot see a GraphQL document, so a mutation marked as a read is not caught, except with a site's own token.
- A GraphQL backend of the app's own is declared in `contract/apis.json`, since `contract/backend.json` describes methods and paths.
- A content service read by GraphQL with a site's own token must answer `GET`, and needs the site's own gateway. `api-graphql` sends that way with `useGet`, and Apollo's own link with `useGETForQueries`.
- A connector that ignores `send` and calls `fetch` itself gets no token, so it fails where it is written and not in a visitor's hands.
