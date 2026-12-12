# @inregisterai/scan

[See a sample report](https://www.inregisterai.dev/scan/sample/), made by this scanner on a made-up app.

Scan a React codebase for design-system drift. It reads your code as text and tells you, file by file, what was built by hand that your shared components, tokens and API layer already provide:

- controls built by hand, such as a raw `<button>` instead of your `Button`
- colours typed in, with the nearest token from your own CSS
- words typed into the screen instead of coming from your translation files
- backend calls written by hand, with the RTK Query hook to use instead
- likely copies of the same component
- accessibility gaps, such as an unlabelled field

Nothing is uploaded. It needs no install and no account.

## Run it

Node 22 or later:

```sh
npx @inregisterai/scan src
```

Bun works too: `bunx @inregisterai/scan src`.

It prints a summary and writes three files to `drift-scan/` in the folder you run it from:

- `index.html`: the report. Open it in a browser: every finding, with what to use instead, drawn in your own brand's colours and fonts when your tokens give them.
- `findings.md`: every finding grouped by file, with the line and what to use instead. Give it to an AI tool to work through, or read it yourself.
- `findings.json`: the same data as `--json`, for scripts.

Nothing else is written. Add `drift-scan/` to your `.gitignore` if you do not want to commit it.

| Option | What it does |
|---|---|
| `<folder>` | The code to read. Required |
| `--config <file>` | The settings file. Without it, `drift-scan.config.json` is looked for in the folder, then in the current folder |
| `--preset <name>` | `generic-react` (the default) or the path of a preset JSON file |
| `--copy-threshold <0-1>` | How alike two pieces of code must be to count as a likely copy. The default is 0.35 |
| `--report <file.html>` | Write only the report, to this file, instead of the three files in `drift-scan/` |
| `--no-report` | Write no files, only the summary |
| `--json` | Print the whole result as JSON (see below). No report is written unless `--report` is given |
| `--fail-on <kinds>` | Exit 1 when any of these kinds has findings, for CI |
| `--help` | Print the usage |

Exit codes: 0 done, 1 blocked by `--fail-on`, 2 a setup problem such as a bad settings file.

## Tell it what "shared" means

With no settings, every component counts as the app's own, and the scan says so. Put `drift-scan.config.json` in the folder you scan. Every key is optional, and paths are read from the file's own folder:

```json
{
  "include": ["src/**"],
  "exclude": ["src/dev-tools/**"],
  "shared": {
    "packageExports": [{ "entry": "../ui/src/index.ts", "importPath": "@acme/ui" }],
    "importSources": ["@acme/icons"]
  },
  "contract": {
    "markers": [".injectEndpoints("],
    "allowCalls": ["https://api.segment.io/**"]
  },
  "tokens": { "css": ["../tokens/*.css"] }
}
```

- `shared.packageExports`: every component your library's entry file exports counts as shared.
- `shared.importSources`: anything imported from these modules counts as shared. `@acme/ui` covers `@acme/ui/button`.
- `contract.markers`: a file holding one of these is your API layer. Its RTK Query endpoints are read, so a hand-written `fetch` is told which hook to use.
- `tokens.css`: CSS custom properties. A typed-in colour is told the nearest token, and the report takes your colours and fonts from them.

A typo in a key, or a value of the wrong type, stops the scan with exit code 2 and names the key.

## JSON output

`--json` prints one object. Its shape is versioned by `formatVersion`. Within a version, fields are only ever added, never renamed or removed.

```json
{
  "formatVersion": 1,
  "folder": "src",
  "filesRead": 120,
  "findings": [
    { "kind": "typed-in-colour", "file": "Screen.tsx", "line": 3, "what": "A colour typed in: #ff0000.", "instead": "Use the token --color-danger. It is the closest one in your token files." }
  ],
  "counts": { "hand-rolled-control": 4, "typed-in-colour": 12, "typed-in-words": 30, "hand-written-call": 2, "likely-copy": 1, "accessibility-gap": 3 },
  "fromSharedList": 0.62,
  "colours": { "distinct": 9, "nearIdenticalGroups": 2 }
}
```

| Field | Meaning |
|---|---|
| `formatVersion` | The version of this shape. It is 1 |
| `folder` | The folder that was scanned, as given |
| `filesRead` | How many source files were read |
| `findings[]` | Every finding: `kind`, `file` (from the scanned folder), `line` (from 1), `what` happened and what to do `instead` |
| `counts` | The number of findings of each kind. Every kind is present, at 0 when there are none |
| `fromSharedList` | Of the controls and sections on screen, the share that come from your shared components, from 0 to 1 |
| `colours` | Distinct colours typed in, and how many groups of near-identical ones there are |

The kinds are `hand-rolled-control`, `typed-in-colour`, `typed-in-words`, `hand-written-call`, `likely-copy` and `accessibility-gap`.

## Licence

Apache-2.0. Made by [InRegisterAi](https://www.inregisterai.dev).
