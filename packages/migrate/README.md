# @inregisterai/migrate

## Two steps

In your site's own folder, with Node 22 or later and no copy of this repository:

```sh
npx @inregisterai/scan src
npx @inregisterai/migrate
```

The second command reads `drift-scan/findings.json`, finds your token files and config, and brings the recipes with it. It shows a short plan and writes the whole diff to `drift-scan/plan.diff`. In a terminal it asks once. With no terminal it changes nothing unless you add `--yes`. After writing it scans again and writes what is left to `drift-scan/left-to-do.md`, by file, for you or an AI tool.

| Option | What it does |
|---|---|
| `--yes` | Makes the changes without asking |
| `--allow-dirty` | Writes over files with uncommitted work, or in a folder that is not in git |
| `--swap` | Also swaps the library components that have one right answer, where the site can draw them once mounted. Refused on a site with a dark look |
| `--out <folder>` | Where the draft definition goes. Default: `<site>-inregister`, beside the site |
| `--recipes <folder>` | Uses these recipes, not the ones in the package. They may be for any component library |
| `--no-install` | Never adds the release to the site. Uses the site cannot draw are held back |
| `--release-package <tarball>` | Installs this release, not the one on npm |
| `--registry <address>` | Writes the registry the brand is followed from into the mount folder: an `https` address, or `http` on this machine |

Your own colours, corners, fonts and shadows are connected to the brand: `--primary: #1d4ed8` becomes `--primary: var(--site-primary, #1d4ed8)`, and the draft brand holds `--site-primary`. Only the ordinary look is touched, and the screen looks the same. A name set twice is connected where the cascade picks it. Three numbers that the site wraps in `hsl()` are held as `--site-*-hsl`. A MUI site's one `ThemeProvider` is swapped for one that lays the brand's changes over the site's theme, when that is certain. See [record 0099](https://github.com/jckirwan/inregisterai/blob/main/docs/decisions/0099-migration-connects-the-brand-first.md).

By default no component is swapped: your AI tool moves them, from the work list. With `--swap`, a library component is swapped only when your site can draw the element that replaces it. When your site has no runtime, the plan says so and the same yes adds it: the release (`@inregisterai/release`, installed as `@inregister/release` with your own package manager), a `src/inregister/` folder that loads the stylesheets and defines the atoms used, and the import in your app's entry when it is certain. A site that draws on a server, such as one on Next.js, keeps its components. `--no-install` leaves it out, and those uses are held back. `--release-package <tarball>` installs a release you packed yourself. See [migrating](https://github.com/jckirwan/inregisterai/blob/main/docs/migrating.md).

## The commands one at a time

Two tools built on a drift scan's `findings.json`, and one that reads a running site. The decisions are in [0026](https://github.com/jckirwan/inregisterai/blob/main/docs/decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md), [0033](https://github.com/jckirwan/inregisterai/blob/main/docs/decisions/0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md) and [0037](https://github.com/jckirwan/inregisterai/blob/main/docs/decisions/0037-capture-reads-the-rendered-site.md). The guide is [docs/migrating.md](https://github.com/jckirwan/inregisterai/blob/main/docs/migrating.md).

From npm, with Node 22 or later: `npx @inregisterai/migrate <command> ...`, which runs `inregisterai-migrate`. From this repository:

```sh
bun packages/migrate/src/cli.ts draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--library-release <folder>] [--against <definition>] [--recipes <folder>] [--name <text>]
bun packages/migrate/src/cli.ts upgrade <definition> [--write]
bun packages/migrate/src/cli.ts fix <findings.json> [--project <folder>] [--tokens <css>] [--brand-css <brands.css>] [--words <words.json> --word-call <name> [--word-from <module>]] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]
bun packages/migrate/src/cli.ts swap <project folder> [--recipes <folder>] [--brand <css>] [--write]
bun packages/migrate/src/cli.ts recipes <folder> [--library <release or definition folder>]
bun packages/migrate/src/cli.ts verify <before.json> <after.json> --keys <file>
bun packages/migrate/src/cli.ts capture <url> [--routes / /about ...] [--widths 390,1440 ...] [--out <folder>] [--library-release <folder>] [--base <definition>] [--name <text>]
```

Exit codes: 0 done, 1 `verify` found a change that did not clear its finding, `recipes` found one the tool would ignore, or the `capture` brand draft still has an error, 2 a setup problem.

The package never imports the scanner. `migrate` with no command runs it as a process of its own: the copy installed in the site, or one exact version it fetches from npm into a folder of its own. It writes into the site's source only when a person says yes, or with `--yes`, `fix --write` or `swap --write`. It never deletes a file. The check is its only rulebook.

`capture` lives in `src/capture/` and is loaded only when it is asked for, so `draft`, `fix` and `verify` never load a browser. It needs Chromium: `bunx playwright install chromium`. It writes `sections.json`, `styles.json`, `screens/<route>-<width>.png`, a draft definition in `brand/`, a short summary in `capture.md`, a first plan of blocks per section in `section-map.md`, and everything else in `details.md`. Defaults: route `/`, widths 390 and 1440, folder `capture`.

What it hands a rebuild, so the right path is the easy one:

- **Steps, not a list of values** (`steps.ts`). A measured value that belongs to a scale becomes a step: written into the draft's own `brands/scales.json` and set in its brand, so the draft passes the check with it. Near values are one step, with the tolerance stated. A new step is named and placed by its size (`card-minus`, `body-plus`, with `after`), and the space steps keep the block defaults. Only values that fit no scale are left as gaps, with the nearest setting.
- **A short summary and a section map** (`summary.ts`, `map.ts`). `capture.md` stays under 40 lines. `section-map.md` suggests blocks for each section, kept only when `find` on the release knows them.
- **Button kinds** (`buttons.ts`). Every button is sorted into primary, secondary, quiet or danger from its markup, styles and screenshot, with the evidence kept. The most frequent look of each kind sets that kind's settings. A button whose evidence disagrees is listed, not guessed.
- **The tap size from the common control** (`tap.ts`). `--tap-min` is the height most controls share, or the primary button's, never the smallest and never under the check's floor. Smaller controls are listed as exceptions for a per-use step.
