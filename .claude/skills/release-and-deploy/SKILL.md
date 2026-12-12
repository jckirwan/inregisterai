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

## 2. Deploy, in this order

1. **The registry** (`render.yaml`, on Render). It is the source of truth.
2. **The site** (Vercel). It follows the registry, so a site ahead of its registry shows the old definition, or a change the old registry cannot serve.

Nobody does this by hand. On every push to `main`, `.github/workflows/deploy.yml` starts the registry's deploy through its deploy hook, waits until `GET /health` reports that commit (or a later one) in `commit`, and only then starts the site's deploy hook. Vercel's own deploys of `main` are off in `vercel.json`; pull request previews still build. The hooks are the repository secrets `RENDER_DEPLOY_HOOK` and `VERCEL_DEPLOY_HOOK`.

If the workflow fails waiting, the site was not deployed: look at the deploy on Render, then run the workflow again from the Actions tab (`workflow_dispatch`).

## 3. The scanner on npm

Only when `packages/scan` changed and a release is wanted. The maintainer publishes from a real terminal (npm two-factor sign-in needs one):

```sh
SCAN_VERSION=<version> bun packages/scan/build.ts <out-dir>
cd <out-dir> && npm publish --access public
```

Raise the version for any change a user can see. See `docs/scanning.md`, "Publish the package".
