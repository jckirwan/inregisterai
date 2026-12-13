# 0035. Calls can go to other APIs, send headers the site gives, fix values, and be turned by registered maps

**Status:** Accepted, 2026-12-13, by the maintainer
**Box:** State: API (the contract layer)

Adds to [0011](0011-one-doorway-to-the-backend.md) and [0023](0023-state-pieces-tiers-file-and-one-api-cache.md). Issues [#85](https://github.com/jckirwan/inregisterai/issues/85) and [#86](https://github.com/jckirwan/inregisterai/issues/86).

## Context

A site that reads its content from a content service could not describe its calls. A call could not say what headers it sends, so an access token went in the query string. It could not fix a value such as a content type. `contract/backend.json` had to describe every path, and a third-party API has no such description. Nothing turned an answer (linked entries, a rich text document) into the shape a block draws, so pages could not bind blocks to it.

## Decision

1. **Values the site gives are named, never typed in.** A setting (`{ "$setting": "cms.url" }`) may be seen by anyone. A secret (`{ "$secret": "cms.token" }`) is private. The site gives both to `createClient` by name. The definition, the registry and the snapshot only ever hold the names.
2. **A call can send headers**, each a setting or a secret, with an optional `prefix`. A header typed into the definition is refused (IR632).
3. **A call can fix values** it always sends: a plain value or a setting. Never a secret, because a fixed value goes in the address or the body; and never a field the call also takes (IR634).
4. **A call can go to another API**, declared in `contract/apis.json` with its address as a setting and the headers every call to it sends. Such a call is not compared with `contract/backend.json`. Its `takes` and `returns` are still checked against every page and action that uses them, and each answer against `returns` when it arrives (IR633 for an undeclared API).
5. **A map turns an answer into a block's shape.** It is declared in `contract/maps.json` with the call it is for and the shape it gives, and a page names it in its `data`. The check reads the page's binds against the map's shape (IR606, IR635). The code is the site's own, registered with the contract layer by name, as owner code comes from the site's build (0023). What it gives is checked against its shape before a block sees it.

## Consequences

- An access token never has to go in an address, and is never written in the definition.
- A site can describe a content service's calls once, with no hand-written backend description.
- Pages bind blocks to content through a named, checked step, not hand-written glue.
- New check codes in area 6: IR632 to IR635.
- A secret given to a client in the browser is seen by visitors. The guide says to give the browser only tokens meant to be public.
- `contract/apis.json` and `contract/maps.json` are written by hand or through the overlay for now; the door does not yet take them as parts of a change.
