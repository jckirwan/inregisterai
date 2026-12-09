# messy-app

This is a made-up example of drift. It is here for the scanner in `packages/scan` to read.

It shows what a small product looks like after a few months of several people building screens with AI tools and no shared system: many slightly different buttons, colours typed straight in, words typed into the screen, backend calls written by hand, and near-copies of the same section.

It does not build or run. Nothing in it should be copied.

To scan it:

```sh
bun packages/scan/src/cli.ts apps/messy-app --definition definition --report generated/health-report.html
```
