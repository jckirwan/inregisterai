# 0326. A brand rounds its dialogs, drawers and sheets

**Status:** Proposed, 2027-01-02. Built as `--overlay-radius`
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** UI config and brand: brand settings

## Context

A dialog took the card radius, and a drawer or a sheet had square corners unless each use named a `round` step, which goes no further than the card radius. A site with very round sheets could not say so.

## Decision

- **One setting.** `--overlay-radius` rounds every dialog, drawer and sheet.
- **Only corners that face the page.** On a side, the corners on the screen's edge stay square.
- **A use still wins.** A `round` step on one overlay is read before the brand's setting.

## Consequences

Left unset, every overlay draws as before.
