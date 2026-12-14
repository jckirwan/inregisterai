# 0058. A project has owners who sign in, apart from its key

**Status:** Proposed, 2026-12-15, for the maintainer, who accepts it by merging. Built in #191. Adds to [0025](0025-a-hosted-registry-holds-projects.md) and [0028](0028-the-registry-owners-make-projects.md), and makes [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) answer 6 true for a project
**Box:** The registry service: projects on a hosted registry, sign-in, the door

## Context

Some changes at the door need the registry's owner, not just a writer: the tiers file (IR901), an owner's code (IR902), a behaviour's code (IR903) and the locks on compositions (IR905). On the shared registry the owner is a signed-in login on `INREGISTER_MAINTAINERS`. The write key is never the owner, because it is no one in particular, and a lock that any key holder could lift would hold no one.

A project on a hosted registry (`/p/<name>`, record 0025) only has its key. Its key is a writer and never the owner. So the team that uses a project cannot lock a setting on its own compositions, change its tiers or register code, though record 0053 says the application owner locks settings in their own registry. Issue #191.

Three things must hold whatever the answer is:

- A project's owner passes the owner rules for that project and for nothing else: not the shared registry, not another project.
- A key alone never passes them, on a project or anywhere else.
- Nothing a caller sends in a header or an address can make them an owner.

## Decision

1. **A project names its owners.** A project keeps a list of owners with its name and key hash: GitHub accounts as `login:id`, the same form as `INREGISTER_MAINTAINERS`. Both must match, so a renamed or reused login gets nothing, and an entry with no number is refused. A new project has none.
2. **A maintainer of the registry names them.** `PUT /projects/<name>/owners` with `{ "owners": ["alice:12345"] }` sets the whole list; `[]` takes every owner off. Only a signed-in login on `INREGISTER_MAINTAINERS` may do it. The write key may not: it may make a project and give it a new key (0028), but naming an owner would let a key holder make someone the owner, and so pass the owner rules by the back way. Each change is logged with who made it and the project's name. `GET /projects/<name>/owners` shows the list to whoever may make projects.
3. **An owner opens their project by signing in.** A sign-in of a named owner opens everything under `/p/<name>/`, in place of the project's key: the routes, the MCP door and a ticket for `/live`. The login must still be a writer of the service (`INREGISTER_WRITERS`), as for any sign-in, and the list is read on every request, so taking an owner off stops them at once. A project's `401` names the project's own sign-in details (`/.well-known/oauth-protected-resource/p/<name>/mcp`), so an AI tool pointed at a project can sign in by itself. A sign-in that is not one of the project's owners gets the same `401` as a wrong key, and is counted with the wrong tries.
4. **On their project, an owner passes the owner rules.** IR901, IR902, IR903 and IR905 accept a change from a named owner of the project they are on. Every other rule still holds: the change goes through the one door, the check runs, and a refused change writes nothing and does not move the version.
5. **The key stays a writer.** A project's key opens the project and writes through the door, as before. It never passes the owner rules, whoever holds it.
6. **Owning a project gives nothing anywhere else.** On the shared registry the owner is still only a login on `INREGISTER_MAINTAINERS`. On another project, a login opens it only if that project names it. A maintainer of the shared registry is not the owner of a project unless the project names them.
7. **Who is the owner is said inside the service only.** The project's front door checks the sign-in, then tells the project who it is through the request itself, in the same process. It is never a header, a cookie or a part of an address, so nothing a caller sends can claim it. The shared registry never reads it.

## Consequences

- A team on a hosted registry can lock settings on its own compositions, change its tiers and register its code, by signing in. A script that writes with the project's key cannot, and is told so by the same rule codes.
- No new rule codes. The owner rules keep their codes and their messages; their fixes say to ask the maintainer, or on a project its owner.
- One sign-in works on the shared registry and on every project that names that login. A token is not bound to one project. Taking a login off `INREGISTER_WRITERS` stops it everywhere; taking it off a project's owners stops it on that project.
- An owner must be able to sign in, so a hosted registry with no GitHub sign-in set has no project owners, and a registry with no `INREGISTER_MAINTAINERS` cannot name any. Both are said in `docs/registry.md`.
- The owners list is kept in the project's `project.json` in the store. A stored list with an entry that is not `login:id` is not used: the project starts with no owners and the log says so.

## Not decided here

- Whether an owner may name other owners, or give their project a new key. Today only the registry's maintainers name owners, and only its owners (0028) give a new key.
- A token that works for one project only.
- A read-only key for browsers (0025).
