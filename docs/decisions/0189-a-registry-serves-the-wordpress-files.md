# 0189. A registry serves the WordPress files

**Status:** Proposed, 2026-12-31
**Waits for:** the maintainer to accept the new route and the new `/live` key.
**Box:** State: the registry service. Components: subscription

## Context

`generate` writes what a WordPress plugin needs under `wordpress/`. A registry served none of it. So a plugin following a registry had to get the files some other way, and could not tell when they changed.

## The ways weighed

- **Serve the files a build wrote to disk.** It needs `--out`, and an address would have to be turned into a path on disk.
- **Put them in the `definition` key.** Every site that follows would carry files it never reads.
- **Work them out in memory and serve them by name.** Chosen.

## Decision

- `GET /wordpress/<file>` answers one file, for a definition that names the `wordpress` target. It is worked out from the definition as it stands, once for each version.
- `GET /wordpress/index.json` lists every file with its hash. The `wordpress` key of `/live` and `/state` has the same list, so a follower is told only when a file changed.
- Each answer has an `ETag` made from its bytes, and answers `If-None-Match` with `304`.
- Anyone may read them, as they may read the definition they are made from. A project asks for its key on every route, these too.
- A name is looked up in a list held in memory. No path is ever built from an address.

## Consequences

- A plugin keeps its files in step with the registry without a build.
- The files are as large as they are in a build, and are worked out only when someone asks or follows.
