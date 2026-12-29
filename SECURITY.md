# Security

## Reporting a problem

Please report a security problem privately, through the repository's GitHub page: **Security, Report a vulnerability**. Do not open a public issue.

Say what is affected (the registry service, its sign-in, the MCP server, the web runtime or the self-hosted setup), how to reproduce it, and what an attacker could do with it. You will get an answer within seven days.

## What is in scope

- The registry service (`packages/service`): sign-in, tokens, the write key, rate limits, the WebSocket, the MCP server.
- The self-hosted setup in `deploy/`.
- The web runtime and blocks (`packages/web`), for example a way for a definition to run script in a page.

## Running your own registry safely

- Keep `GITHUB_CLIENT_SECRET`, `INREGISTER_WRITE_KEY`, `INREGISTER_TOKEN_KEY`, `INREGISTER_BUILD_HOOK` and the database password out of the repository. `deploy/.env` is ignored by git for that reason.
- Give `INREGISTER_WRITERS` only the people who may change your design system. Reading stays open to anyone.
- Serve the registry over HTTPS only. The Caddy proxy in `deploy/` does this for you.
- A drawing service on another machine (`inregister draw --hosted`) is for content anyone may read, and nothing else. Give it a key of its own, never the project's, and put it behind a proxy that ends TLS ([guide](docs/hosted-drawing.md)).
