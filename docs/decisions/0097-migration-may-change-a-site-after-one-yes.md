# 0097. Migration may change a site, after one yes, and ends in a bridge

**Status:** Accepted, 2026-12-25, with the merge of #377. Replaces parts of [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md): that nothing is written in the scanned project but by `fix`, and that `findings.json` is the only tie to the scanner. Replaces one part of [0033](0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md): that a draft brand holds only the site's own settings. The rest of both stands. Issue [#375](https://github.com/jckirwan/inregisterai/issues/375). Partly replaced by [0099](0099-migration-connects-the-brand-first.md): parts 2, 4 and 7.
**Box:** None: outside the layers, as 0026 is. It drafts for the UI config registry and the contract, and uses recipes from the block registry.

## Context

0026 gave a team a draft in a new folder and a few certain fixes. A person then had to install the release, write a whole brand and swap components by hand. Most of that has one right answer.

## Decision

1. **Two steps.** `scan`, then `migrate`. The second drafts, fixes, swaps, scans again and lists what is left.
2. **One yes, after the whole plan.** Everything is worked out on a copy. The full diff is written before the question. With no terminal, nothing changes without `--yes`. Work not in git is not written over without `--allow-dirty`.
3. **What it may write in a site:** its reports, certain fixes, certain swaps, the release as a dependency at one exact version, one folder (`src/inregister/`), and one import in an entry that is certain. It never deletes a file or writes through a link. The draft definition stays outside the site.
4. **A swap is data.** The rule is in the recipe's `recipe.json`. A use moves only when every prop maps and the swap would not change what it does. Any other use stays, with its reason. A site drawn on a server keeps its components.
5. **The draft brand is whole.** The site's settings come first, from its ordinary look and never its dark one. A starter from the release fills the rest and is marked. The check is the judge: a value it refuses is moved, a starter value before one of the site's, and each move is written down.
6. **The scanner stays apart.** `migrate` runs it as a process, at one exact version, and never imports it. The scanner still never names `migrate` ([0018](0018-the-scanner-measures.md)).
7. **The mount is a bridge, not the product.** It holds atoms and a copy of the draft brand, and follows no registry. The to-do list ends with the way off it: finish the draft, serve it from a registry, follow it live, and take the copied stylesheet out.

## Consequences

- A site can draw its first atoms the same day, in its own colours.
- Until the last step is done, the site has a component library and not a design system ([0002](0002-not-a-component-library.md)). A change to the draft brand does not reach it.
- On a real site most library uses are still left for a person or an AI tool.
- A swap rule is a promise about someone else's component, so each needs a test, and near misses that stay untouched.
- `migrate` installs the release it was built with, so the release is published first.
