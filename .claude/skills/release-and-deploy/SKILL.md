---
name: release-and-deploy
description: 'Get a change from a branch to the live registry and site in the right order: pull request with sign-off, checks, maintainer merge, registry first (Render), site second (Vercel), and an npm release of the scanner when needed. Use when shipping anything.'
---

# Release and deploy

Nothing reaches `main` half-checked, and an AI tool never merges its own pull request.

## 1. The pull request

- Branch from `main`. Commit with `git commit -s` (the DCO sign-off; CI fails without it).
- The description says `Closes #N` and names the box it serves.
- Run the gate and paste the real output:

```sh
bun run format definition --check
bun run check
bun run docs --check
bun run typecheck
bun test
bun run a11y      # anything a person can see; CI cannot run it
```

- The `checks` and `sign-off` jobs must pass. The maintainer reviews and merges.

## A product release

The version is `RELEASE_VERSION` in `packages/web/src/release.ts`, and nowhere else; `server.json` carries the same number (see section 4). Before 1.0, a change that breaks a site raises the minor version. Every release has an entry in `CHANGELOG.md` at the top of the repository: Added, Changed, Removed, and an "Upgrading from" section with the fix for each change that breaks. The date stays `Unreleased` until the maintainer tags it. `packages/scan` and `packages/migrate` keep their own changelogs and versions.

## 2. Deploy, in this order

1. **The registry** (`render.yaml`, on Render). It is the source of truth.
2. **The site** (Vercel). It follows the registry, so a site ahead of its registry shows the old definition, or a change the old registry cannot serve.

Nobody does this by hand. On every push to `main`, `.github/workflows/deploy.yml` starts the registry's deploy through its deploy hook, waits until `GET /health` reports that commit (or a later one) in `commit`, and only then starts the site's deploy hook. Once the site's page changes (or after 15 minutes), it runs `bun run live-site --url https://www.inregisterai.dev` for about 30 seconds: a page error, a console error or a blank page fails the run. A page the host's bot protection challenged is a warning and is skipped, not failed. Vercel's own deploys of `main` are off in `vercel.json`; pull request previews still build. The hooks are the repository secrets `RENDER_DEPLOY_HOOK` and `VERCEL_DEPLOY_HOOK`.

If the workflow fails waiting, the site was not deployed: look at the deploy on Render, then run the workflow again from the Actions tab (`workflow_dispatch`).

## 3. The scanner on npm

Only when `packages/scan` changed and a release is wanted. The maintainer publishes from a real terminal (npm two-factor sign-in needs one):

```sh
SCAN_VERSION=<version> bun packages/scan/build.ts <out-dir>
cd <out-dir> && npm publish --access public
```

Raise the version for any change a user can see. See `docs/scanning.md`, "Publish the package".

## The runtime and the migration tool on npm

The maintainer publishes, from a real terminal, in this order:

1. The release: `bun packages/release/build.ts`, then `npm publish --access public` in `packages/release/dist`. Its version is `RELEASE_VERSION`.
2. The scanner, if the version `migrate` runs (`SCAN_VERSION` in `packages/migrate/src/site.ts`) is not on npm yet.
3. `migrate` last: `bun packages/migrate/build.ts`, then publish `packages/migrate/dist`. It installs the release of the version it was built with, so never publish it first.

See `docs/using-in-a-site.md`, "Publish the package".

## 4. The listing in the official MCP registry

The listing follows `server.json` on `main`. The `MCP registry` workflow publishes it when that file changes, so the maintainer's merge is the outward action. Never run the workflow or `mcp-publisher` unasked.

1. Make sure `server.json` at the top of the repository has the release's `version` (the test compares it with `RELEASE.version` in `packages/release/src/library.ts`) and the hosted `/mcp` address.
2. Run the test: `bun test packages/service/test/server-json.test.ts`. It validates against the copy of the registry's schema in `packages/service/test/server.schema.json`. When the registry moves to a newer schema, replace that file and the `$schema` address in `server.json` together.
3. After the merge, check the `MCP registry` run in the Actions tab, then the listing: `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=inregister"`.

The registry accepts each version once, so raise `version` for every new publish. See `docs/self-hosting.md`, "List it in the official MCP registry". Smithery, mcp.so and awesome-mcp-servers are separate, by hand, and are not part of this skill.
