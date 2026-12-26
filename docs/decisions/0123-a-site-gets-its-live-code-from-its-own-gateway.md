# 0123. A site gets its live code from its own gateway

**Status:** Accepted, 2026-12-26. Built, in issues #380 and #381. The gateway route is the maintainer's choice (#380). Adds to [0025](0025-a-hosted-registry-holds-projects.md) and [0060](0060-the-signed-in-visitor-and-the-gateway.md)
**Box:** State: WebSocket, and the subscription in each layer

## Context

A project on a hosted registry opens its live socket only with a one-time code (0025). The code is asked for with the project's key. The registry side was built and the site side was not: `followRegistry` opened `/live` with no code, so a project turned it away, and the live path of [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) did not reach a project.

## Decision

1. **The client gets a code before every connect.** `followRegistry` takes `ticket`: the address of the site's route that gives a code, or a function that gets one. It asks before the first connect and before each connect after a loss. An ask that fails or takes longer than its wait is said once and tried again, waiting longer each time. With no `ticket`, the socket opens as before, so a shared registry needs nothing.
2. **A public site's browser never holds the project key.** The site's gateway (0060) is given the project's address and key as `live`. It answers `POST <prefix>/live-ticket` by asking the registry with the key, and hands the browser the code and nothing else. The key goes only to the address the site named, over `https` (plain `http` only to this machine), and a redirect is not followed. The route has the gateway's own limits: the site's own pages and listed origins, and a share for each caller. The registry's own gateway has no such route.
3. **A server asks for itself.** `inregister draw --follow` reads the project's key from `INREGISTER_PROJECT_KEY` and asks for the code itself. The drawing process is not given the key.

## Consequences

- **Anyone who can reach a site's gateway can follow that site's project.** The limits keep other sites' pages out of a browser and slow a flood. They do not say who the caller is. What `/live` sends is what the public site is drawn from. A project that must stay private needs its site to put its own check in front of the route, or not to follow live.
- A site that only follows has a gateway with no calls in it, so it needs a server.
- A new key for the project stops the old one's codes and sockets (0025). The site's server must be given the new key.
- A project is still not readable with no proof at all.
