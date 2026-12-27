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

## 3. The npm packages

Three packages: `@inregisterai/release`, `@inregisterai/scan` and `@inregisterai/migrate`. The maintainer publishes, from a real terminal (npm's two-step sign-in needs one). An AI tool may run `npm publish --dry-run`, never a publish.

Publish only what changed, and only a version npm does not have (it accepts each once). Keep this order: `migrate` installs the release it was built with and runs the scanner at `SCAN_VERSION` (`packages/migrate/src/site.ts`), so both must be on npm before it.

| Package | Its version is set in |
|---|---|
| release | `RELEASE_VERSION` in `packages/web/src/release.ts` (and `server.json`) |
| scan | `packages/scan/package.json`, the default in `packages/scan/build.ts`, and `SCAN_VERSION` in `packages/migrate/src/site.ts`. A test holds the three together |
| migrate | `packages/migrate/package.json` and the default in `packages/migrate/build.ts` |

### Before

On a clean checkout of `main`, after the merge and a green `deploy` run:

```sh
git status --short        # prints nothing
bun install --frozen-lockfile
npm login                 # an account that may publish in the @inregisterai scope
npm whoami                # prints that account
npm view @inregisterai/release version   # what npm has now. E404 means it was never published
npm view @inregisterai/scan version
npm view @inregisterai/migrate version
```

The three changelogs head the new versions "Unreleased". Put the date on them first if the published files should say it (the two tools carry their changelog in the package).

### Publish

Run each block from the top of the repository. After each, wait for the check to print the new version before the next one.

```sh
# 1. The release
bun packages/release/build.ts
(cd packages/release/dist && npm publish --access public)
npm view @inregisterai/release@"$(node -p "require('./packages/release/dist/package.json').version")" version

# 2. The scanner
bun packages/scan/build.ts
(cd packages/scan/dist && npm publish --access public)
npm view @inregisterai/scan@"$(node -p "require('./packages/scan/dist/package.json').version")" version

# 3. migrate, last
bun packages/migrate/build.ts
(cd packages/migrate/dist && npm publish --access public)
npm view @inregisterai/migrate@"$(node -p "require('./packages/migrate/dist/package.json').version")" version
```

To look before publishing, run `npm publish --dry-run --access public` in the same `dist` folder.

### After

In a folder outside the repository, on a small React site that is committed to git:

```sh
npx @inregisterai/scan@latest src      # writes drift-scan/
npx @inregisterai/migrate@latest       # shows the plan; answer y
npm ls @inregister/release             # the release it installed
```

Then build the site. `migrate` must say it added the release, and the build must pass. npm can take a few minutes to show a new version everywhere.

A version that is wrong cannot be published again. Fix it, raise the version, and publish that. `npm deprecate <package>@<version> "<why>"` warns whoever installs the bad one.

## 4. The listing in the official MCP registry

The listing follows `server.json` on `main`. The `MCP registry` workflow publishes it when that file changes, so the maintainer's merge is the outward action. Never run the workflow or `mcp-publisher` unasked.

1. Make sure `server.json` at the top of the repository has the release's `version` (the test compares it with `RELEASE.version` in `packages/release/src/library.ts`) and the hosted `/mcp` address.
2. Run the test: `bun test packages/service/test/server-json.test.ts`. It validates against the copy of the registry's schema in `packages/service/test/server.schema.json`. When the registry moves to a newer schema, replace that file and the `$schema` address in `server.json` together.
3. After the merge, check the `MCP registry` run in the Actions tab, then the listing: `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=inregister"`.

The registry accepts each version once, so raise `version` for every new publish. See `docs/self-hosting.md`, "List it in the official MCP registry". Smithery, mcp.so and awesome-mcp-servers are separate, by hand, and are not part of this skill.
