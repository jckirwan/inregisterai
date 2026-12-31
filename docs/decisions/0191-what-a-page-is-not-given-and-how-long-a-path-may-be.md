# 0191. What a page is not given, and how long a path may be

**Status:** Proposed, 2026-12-31. Adds to [0143](0143-a-page-gets-what-it-draws-from.md) and to section 7 of [0170](0170-an-editor-draws-the-blocks-it-saves.md)
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: block registry and page registry (what a site is handed from them), the door

## Context

Release 0.24.0 adds many settings to the atoms. Three limits had to be settled with them: what a page downloads, what saved HTML may keep, and how much work one definition can make the check do.

## Decision

- **A page is not given what an atom takes.** `web/definition.json`, the `definition` key and the `def:` pieces leave out the `props` of coded atoms. The atom's own code reads its settings, and the check holds each use to the card before it is published. A composition's `props` stay in: a site may hand one its values, and they are held to their shapes on the page.
- **What a server drew from a list stays until the list comes.** A plot, a schedule or a block of rich text gets its rows, events or value handed over, and they are not in the HTML. So a saved one keeps its drawing until the page gives it. Section 7 of 0170 lists it with the rest.
- **Two spoken names are held to the words that may be shown, not to a reason:** `aria-valuetext` on a slider and `aria-label` on a part of a segment field. Each is written again as the block wakes.
- **A path has at most 64 parts** (IR329), in a bind and in what an action sets. The check follows paths through each other, so without an end a small definition could keep it busy for minutes. No page needs one near that long.

## Turned down

- **Leave out the atoms a site does not use.** 0143 weighed it: a live change that needs one would wait for a second fetch.
- **A limit on the check's time.** It would refuse the same definition on a slow machine and pass it on a fast one.

## Consequences

- Code of a site's own that reads an atom's settings from `web/definition.json` finds none. Their names are in `registry/shared-list.json`, and `get` gives the whole card.
- A tool that draws atoms in each of their settings reads the definition itself, as the product's own tests do.
