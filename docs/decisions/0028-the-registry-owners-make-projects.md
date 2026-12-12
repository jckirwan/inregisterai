# 0028. The registry's owners make projects and give them new keys

**Status:** Accepted, 2026-12-13 (decided by the maintainer)
**Box:** State: state registry (its door)

## Context

[0025](0025-a-hosted-registry-holds-projects.md) point 3 lets anyone who may write the shared registry (its write key, or any sign-in) make a project and give any project a new key. A security review found the cost: a writer who is not one of the registry's owners could give another team's project a new key, receive it, and so take that project over and lock its team out.

## Decision

1. **The registry's owners make projects and give them new keys.** The owners are the holder of the shared registry's write key, and the people listed in `INREGISTER_MAINTAINERS`. That list works like code owners in a repository: it may name several people, each as a GitHub login and account number (`login:id`), so a renamed or reused login gets nothing.
2. **Any other signed-in writer is refused** with 403 on `POST /projects` and `POST /projects/<name>/key`. They may still list projects with `GET /projects`.
3. **Each new project and each new key is logged** with who did it and the project's name, never the key.

Everything else in 0025 point 3 stands: the key is shown once, only its hash is kept, projects are off unless `INREGISTER_PROJECTS` is set, and the limits on count and size hold.

## Consequences

- Replaces 0025 point 3 on who may make projects and give them new keys.
- Whoever runs a registry names its owners once, in `INREGISTER_MAINTAINERS`. A registry with no list has the write key as its only owner.
- The same list already decides who may change the tiers file ([0023](0023-state-pieces-tiers-file-and-one-api-cache.md)), so one list names the registry's owners for both.
