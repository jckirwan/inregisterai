# 0025. A hosted registry holds projects, and says which release a block came in

**Status:** Accepted, 2026-12-13 (by recommendation; the maintainer confirms at review). Point 3 partly replaced by [0028](0028-the-registry-owners-make-projects.md): who makes projects and gives them new keys.
**Box:** State: state registry (its door, MCP); components: block registry

## Context

A hosted registry is one shared definition. Issue 39 found four problems in using it for a real project.

1. The hosted list carries blocks the release does not (`band`, `wordmark`, `tooltip`, `mosaic`). An agent finds a block it cannot use. Anyone allowed to write changes the one list everyone reads.
2. A new block named `chip` was refused (IR119) because `chip` is another name of the released `tag`. The project cannot change `tag`, so it could not move.
3. `register` over MCP writes the generated files, but runs none of a project's own steps after them, so its types and bundles go stale.
4. Two teams cannot share a hosted registry: they would see and change each other's blocks.

[0005](0005-one-door-guarded-by-the-check.md) keeps one door and the check. [0006](0006-first-paint-from-a-snapshot.md) makes a site follow a registry. Neither says what a registry is shared by, or what "the list" means when a release and a registry have drifted apart.

## Decision

1. **The registry says which blocks are not in its release.** `find` and `get` mark a coded block that is registered on this registry and that the release does not carry: "registered here, not in the release". The first line of `find` already says which release the registry runs. A block that is marked cannot be drawn by a site built on that release.
2. **A hosted registry may hold projects.** A project is a registry of its own on the same service: its own definition, built on the release's library, its own saved changes and its own key. It is reached under `/p/<name>/`, with the same routes, MCP door and `/live` socket as the shared registry. Every request to a project, for reading as well as writing, needs that project's key (`Authorization: Bearer <key>`). An unknown project and a wrong key get the same answer. Because a project is built on the release's library, its `find` returns the release's blocks and its own, and never a block the release cannot draw.
3. **Who makes projects.** Whoever may write the shared registry (its write key, or a sign-in) makes a project with `POST /projects`, lists them with `GET /projects`, and gives one a new key with `POST /projects/<name>/key`. The key is shown once. Only its hash is kept. Projects are off unless `INREGISTER_PROJECTS` is set. The service holds at most `INREGISTER_MAX_PROJECTS` (default 20, and a stored project that cannot start still counts), and a project holds at most `INREGISTER_PROJECT_MAX_BYTES` (default 8 MB) and `INREGISTER_PROJECT_MAX_FILES` (default 1000). A change past either is refused with a clear message and writes nothing. Making and changing projects happens one at a time, and a stored name that is not a valid project name is never used.
4. **Every project still goes through the one door.** `register` on a project applies the change to a copy, runs the check, and refuses or writes, as in [0005](0005-one-door-guarded-by-the-check.md). There is no other way in.
5. **A definition may shadow a released block's other name.** A block the definition registers may have the name, or another name, of a released block's other name. It is a warning, IR133, not an error. The definition's block wins, and the released block's other name is no longer offered for it. A definition may not give a released block's own name to a new block, and may not use another name that is a block's own name. IR119 holds for those.
6. **A project may name a command to run after `register`.** `postGenerate` in `inregister.json` is run from the definition folder after the generated files are written. It runs on its own, with a short list of environment variables, and how it ended is said in the log. The change stays in whatever the command does. It runs only when the person who starts the registry on their own machine asks with `--run-post-generate`. The flag is refused with `--public`, and when host names are set, because the command is a shell command. A hosted registry never runs one. This is the same line as "a site never runs code it did not build" in [0023](0023-state-pieces-tiers-file-and-one-api-cache.md).

## Consequences

- Two projects on one hosted registry cannot see or change each other's blocks. The shared registry is unchanged: it stays the demonstration and the source of the release.
- A site follows its own project's registry. The shared registry's sample definition is no longer where a team's blocks go.
- A project's pages are fetched with its key, from a build (server side). The page viewer a browser opens at `/pages/<name>` on the shared registry does not work for a project, because a browser cannot send the key. A browser cannot set a header on a web socket, so it asks `POST /p/<name>/live-ticket` (key in the header) for a ticket that lasts 30 seconds and works once, and opens `/live?ticket=<ticket>`. The key itself is never put in an address, and a key or ticket in an address is taken out before a request goes further. A separate read-only key for browsers is left for later.
- A project's working copy is made again from the store at each start. With no database set, a project is lost at the next restart, like every other change on a host that wipes its disk. Set a database.
- Projects share the one process and one replica, as subscribers do. Each project has a drawing process of its own, started when its first page is asked for.
- The release's library must be on the service (`dist/release/library`, or `INREGISTER_LIBRARY`). A service without it has projects off and says so in the log.
- IR133 is a warning and is documented in the troubleshooting list.

## Not decided here

- Quotas beyond a count of projects (size of a project, rate of writes per project).
- Deleting a project. Today a project is kept until its saved files are removed from the store by hand.
- Projects on another release than the one the service runs.
