# 0188. A site's own block may sit close to another

**Status:** Proposed, 2026-12-31
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: the block registry, the check

## Context

IR403 refuses two compositions whose blocks are arranged the same or nearly the same way, until one says why it differs with `distinctFrom`. That is right for a shared list kept by people who can give a reason. A site may want two popups that differ only a little, and somebody using a block builder cannot be asked to write one.

A card has no mark that says whose it is. Every composition is the definition's own since [0062](0062-the-product-ships-atoms-and-recipes.md). Locks tell a library's atoms from the rest, and nothing more.

## Decision

- A card may say `"own": true`. It means the block is a site's own, made for that site.
- IR403 is then a warning when either of the two cards says it. It is still an error for every other pair.
- IR401 and IR402, a part of a page rebuilt from a block that exists, stay errors. So does every other rule.
- A tool that writes blocks for a site, such as a block builder, sets the mark. A recipe does not carry it.
- IR404 refuses an `own` that is not true or false, and a `distinctFrom` that is not a list of names and reasons.

## Weighed

- A switch for the whole definition: it would hide the copies the rule is there to find.
- Guessing from the folder a card came from: `registerFrom` holds recipes and a site's own cards alike.

## Consequences

- A warning does not stop the door. A site can gather near copies, and the check keeps saying so.
