# 0034. Changing an owner's code needs the maintainer

**Status:** Accepted, 2026-12-13, by the maintainer
**Box:** State: state registry (its door), owners

Adds to [0023](0023-state-pieces-tiers-file-and-one-api-cache.md) and [0028](0028-the-registry-owners-make-projects.md). Issue [#93](https://github.com/jckirwan/inregisterai/issues/93).

## Context

An owner of state may name its code in `state/<owner>.json` (`"code": { "web": "signup.ts" }`). That code runs on every site that activates the owner, and the registry serves it at `/owners/<name>.js`. Any writer could change the `code` field through the door: point an owner at another file, give a new owner code, or take it away. The tiers file, which only decides what loads, already needs the maintainer (IR901). Code that runs is at least as sensitive.

## Decision

1. **Adding, changing or taking away an owner's `code` through the door needs the maintainer.** That covers a change whose `code` differs from what the owner has now, a new owner with `code`, and removing an owner that has `code`. Anyone else is refused, and the whole change with them, with `IR902`: "Only the maintainer may change the code of the owner "<name>", which runs on every site that activates it."
2. **The maintainer is the same as for the tiers file.** A GitHub sign-in on `INREGISTER_MAINTAINERS` (`login:id`). The write key is no one in particular, so it is refused here as it is for the tiers file. A registry on one machine counts its one user as the maintainer.
3. **Every other change to an owner stays open to every writer**, as long as it keeps `code` as it is.

## The write key

[0028](0028-the-registry-owners-make-projects.md) counts the holder of the write key among the registry's owners for projects, and that stays as it is. For owner code this record follows the tiers rule instead: it needs a signed-in maintainer, and the write key is refused, because owner code runs on sites. The maintainer confirmed this when accepting the record.

## Consequences

- A new door code, IR902, beside IR900 and IR901. It is a refusal the service makes at the door (`packages/service/src/registry.ts`), not a rule in `packages/check`.
- A writer who only edits an owner's slices or actions meets no new rule.
- The check still refuses owner code that imports files it cannot serve, or names it cannot read (IR631).
