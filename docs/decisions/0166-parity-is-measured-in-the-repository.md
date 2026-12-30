# 0166. Parity is measured in the repository, with libraries fetched when it runs

**Status:** Proposed, 2026-12-30 (#510, part of #399). Built as proposed below. Adds to [0062](0062-the-product-ships-atoms-and-recipes.md).
**Waits for:** the maintainer to agree to the three choices at the end.
**Box:** Components: recipes

## Context

0062 gives each recipe the figures of how close it is to the library component it matches. They came from a private tool and were copied in by hand. A change to an atom could make one untrue, and nothing would say so. The brands behind them were not kept here either, so nobody else could measure them.

## Decision

- **`bun run parity` measures every figure again.** It draws the library's component and our recipe in Chromium, each on a page of its own with the same words, and compares the pictures and what a screen reader could say after each key. `tools/parity/pairs.ts` holds the pages, and `tools/parity/brands.ts` the two brands.
- **A brand there is written from the library's own public theme values.** Where a readability floor refuses one, the nearest that passes is used. That difference is one the product keeps.
- **CI holds the figures** (`.github/workflows/parity.yml`). A picture may move by 1 point, and a keyboard difference by none. Each page is looked at until two looks in a row are the same, to the pixel and to the role, and one that never is stops the run (#533). The figures are those of CI's machine, since each system draws letters its own way.
- **No code of a library is kept here.** MUI comes from npm at a locked version. shadcn/ui is code its registry hands out with no version, so each answer is pinned by its hash in `tools/parity/kit/shadcn.json`. A file that changed, or that nobody pinned, is refused before it is read or written. `--pin` takes what is there now, for a person to look at in a diff.
- **Fetched code never runs on the machine, only in the browser.** Packages install without their scripts, and esbuild puts the pages together, since it runs nothing it reads. The theme's values are checked to be plain colours and lengths before they reach a stylesheet. The job may only read the repository, and has no secret.
- **`tools/parity` may name the two libraries and import their components,** as recipes may under 0062. Matching is its job.
- **A match or a recipe with nothing measured says why.** A test holds it.

## Consequences

- The figures are new, and many are higher than the ones they replace. The old ones came from brands tuned to each page. These come from one brand for each library, which is what a site has.
- A picture's figure counts pixels, so words one pixel to the side count as different. It says how much a person laying one over the other would see, not how much looks wrong.
- When shadcn/ui changes a component, the job fails until someone has looked at the change and pinned it.

## For the maintainer

1. May `tools/parity` be under the matching exception of 0062? It is proposed that it may.
2. Should a changed shadcn/ui file stop the job? It is proposed that it should, since the job would otherwise use code nobody has seen.
3. Are the new figures the ones to show over MCP, though many are higher? It is proposed that they are, since anyone can measure them again.
