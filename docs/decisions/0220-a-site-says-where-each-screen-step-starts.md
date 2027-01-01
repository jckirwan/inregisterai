# 0220. A site says where each screen step starts

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

The screen steps `sm` to `2xl` started at Tailwind's widths, fixed by the product. A site whose design changes at other widths could not say so. Media queries cannot read custom properties, so a brand setting cannot carry a width.

## Decision

- `inregister.json` may say `screens`: the width in `rem` each existing step starts at. It is said once for the whole definition. No step is added, and no use changes. It is not a brand's, because one stylesheet serves every brand.
- Widths grow from step to step and start above 20rem (320px). `rem` keeps text zoom working (WCAG 2.2, 1.4.4 and 1.4.10). The check refuses others (IR388 to IR390).
- The brand stylesheet is written with the site's widths. The built atoms' stylesheet has its known queries swapped by one function, `withScreens`, which the registry and `generate` call. It fails when it finds no query, so a changed build is not a site quietly on the usual widths.
- The runtime reads the same widths from the definition: behaviours that follow the screen, columns placed by script, pages a server draws, and a live change.
- Container queries are not touched.
- With no `screens`, every byte and file name is as before. With it, `generate` writes the atoms' stylesheet under a name made from its text.

## What it does not do

- A site's own Tailwind build keeps its own breakpoints.
- `register` does not change `screens`. It is read from the definition's files.
