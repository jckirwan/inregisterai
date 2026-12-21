# migrate

Two tools built on a drift scan's `findings.json`, and one that reads a running site. The decisions are in [0026](../../docs/decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md), [0033](../../docs/decisions/0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md) and [0037](../../docs/decisions/0037-capture-reads-the-rendered-site.md). The guide is [docs/migrating.md](../../docs/migrating.md).

From npm, with Node 22 or later: `npx @inregisterai/migrate <command> ...`, which runs `inregisterai-migrate`. From this repository:

```sh
bun packages/migrate/src/cli.ts draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--library-release <folder>] [--against <definition>] [--recipes <folder>] [--name <text>]
bun packages/migrate/src/cli.ts upgrade <definition> [--write]
bun packages/migrate/src/cli.ts fix <findings.json> [--project <folder>] [--tokens <css>] [--brand-css <brands.css>] [--words <words.json> --word-call <name> [--word-from <module>]] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]
bun packages/migrate/src/cli.ts swap <project folder> --recipes <folder> [--brand <css>] [--write]
bun packages/migrate/src/cli.ts verify <before.json> <after.json> --keys <file>
bun packages/migrate/src/cli.ts capture <url> [--routes / /about ...] [--widths 390,1440 ...] [--out <folder>] [--library-release <folder>] [--base <definition>] [--name <text>]
```

Exit codes: 0 done, 1 `verify` found a change that did not clear its finding, or the `capture` brand draft still has an error, 2 a setup problem.

The package never imports the scanner and never writes into the scanned project unless `fix --write` is given. The check is its only rulebook.

`capture` lives in `src/capture/` and is loaded only when it is asked for, so `draft`, `fix` and `verify` never load a browser. It needs Chromium: `bunx playwright install chromium`. It writes `sections.json`, `styles.json`, `screens/<route>-<width>.png`, a draft definition in `brand/`, a short summary in `capture.md`, a first plan of blocks per section in `section-map.md`, and everything else in `details.md`. Defaults: route `/`, widths 390 and 1440, folder `capture`.

What it hands a rebuild, so the right path is the easy one:

- **Steps, not a list of values** (`steps.ts`). A measured value that belongs to a scale becomes a step: written into the draft's own `brands/scales.json` and set in its brand, so the draft passes the check with it. Near values are one step, with the tolerance stated. A new step is named and placed by its size (`card-minus`, `body-plus`, with `after`), and the space steps keep the block defaults. Only values that fit no scale are left as gaps, with the nearest setting.
- **A short summary and a section map** (`summary.ts`, `map.ts`). `capture.md` stays under 40 lines. `section-map.md` suggests blocks for each section, kept only when `find` on the release knows them.
- **Button kinds** (`buttons.ts`). Every button is sorted into primary, secondary, quiet or danger from its markup, styles and screenshot, with the evidence kept. The most frequent look of each kind sets that kind's settings. A button whose evidence disagrees is listed, not guessed.
- **The tap size from the common control** (`tap.ts`). `--tap-min` is the height most controls share, or the primary button's, never the smallest and never under the check's floor. Smaller controls are listed as exceptions for a per-use step.
