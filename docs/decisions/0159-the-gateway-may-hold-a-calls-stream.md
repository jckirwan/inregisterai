# 0159. The gateway may hold a call's stream

**Status:** Proposed, 2026-12-30, #399. Built for the web
**Waits for:** the maintainer's yes to the gateway holding streams, and to its limits.
**Box:** State: API and the gateway. Adds to [0060](0060-the-signed-in-visitor-and-the-gateway.md) and to point 6 of [0098](0098-a-call-may-stay-live.md)

## Context

0098 lets a site's own stream keep a call live, and refuses a call about the visitor or one whose token the gateway adds. It gives two reasons. A stream could outlive the visitor it was opened for, and the page never has the token. It leaves a stream held by the gateway to a record of its own. [0134](0134-what-state-still-lacks-and-the-choices-it-needs.md) lists what such a design must show.

## Decision

1. **The gateway holds the backend's stream, and the page asks its gateway.** The site gives `streams: { "orders.mine": (send, request) => events }` to `createGateway`. `send` is the one a connector has (0096): it adds the token and goes only under the API's own address. `POST /ir-gateway/stream/<name>` takes the call's input and is guarded as a call is: the same origin rule, limit, input check and session.
2. **The page gives those streams to the layer:** `live: gatewayStreams('/ir-gateway', ['orders.mine'])`. The rest is 0098's: one cache, opened while someone looks, each answer checked. The layer still refuses any other stream for such a call.
3. **A stream does not outlive its session.** It is cut at sign-out, with what was not read yet. It ends when the session is renewed, when the backend refuses the token, and after five minutes at most. Every 30 seconds the adapter is asked if the session is still good, so a sign-out on another copy of the server ends it too. An adapter that cannot tell ends it. In the page, the layer ends it when the visitor leaves.
4. **A stream never renews a session.** The page makes the ordinary call, which renews it or finds the visitor signed out. Then the page opens another.
5. **Nothing is shared.** Each request has its own stream to the backend, so none can carry one visitor's data to another. That costs a connection for each. It is the price of being sure.
6. **There are limits.** 8 for each visitor in one copy of the server, and 1000 in all. A page holds 3 at once and lets go of them in a tab no one looks at. The gateway takes no more from the backend than the page reads.
7. **It needs a server that stays up.** One that runs for each request only cuts streams short. After six short ones in a row the page stops trying, and the call goes by `changes` and `fresh`.
8. **Refused when the gateway is made:** a call that does not read, one that does not go through the gateway, a session passed through as it is, since nothing could say it ended, and the registry's own gateway, which runs no code of a site.

## What was not chosen

- **A ticket that lets the page open the backend's stream itself.** The backend would have to know such tickets, and a sign-out here would not end the stream.
- **A socket in the gateway.** It would be a second kind of connection to guard, and a stream goes one way only.
- **`EventSource` in the page.** It asks by GET with the input in the address, and hides the status of a refusal.

## Consequences

- Only a backend that streams over HTTP is reached, with server-sent events or lines of JSON. A backend with a socket needs `changes`.
- Between a sign-out on another copy of the server and the next ask, a stream may go on for up to 30 seconds and the few seconds a check is kept. `streaming.recheck` makes it shorter.
- What changed while no stream was open is not in it, so the page asks the call once each time one opens again.
- A site over HTTP/1.1 has six connections for each address in a browser. HTTP/2 or later is advised.
