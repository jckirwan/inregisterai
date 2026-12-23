# @inregisterai/scan

[See a sample report](https://www.inregisterai.dev/scan/sample/), made by this scanner on a made-up app.

Scan a React codebase for design-system drift. It reads your code as text and tells you, file by file, what was built by hand that your shared components, tokens and API layer already provide:

- controls built by hand, such as a raw `<button>` instead of your `Button`
- colours typed in, with the nearest token from your own CSS (a colour that defines a custom property is a token, and Tailwind palette classes such as `text-cyan-700` count as typed in)
- words typed into the screen instead of coming from your translation files
- backend calls written by hand, with the RTK Query hook to use instead
- likely copies of the same component
- accessibility gaps, such as an unlabelled field
- host overrides: your own CSS restyling a shared component, or setting a design token, from outside the one place that holds it (when you name the components and tokens)

It also says in one line how the code reaches its backend, such as `axios, TanStack Query`.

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
| `--format <text\|json\|sarif>` | `json` is the same as `--json`. `sarif` prints SARIF 2.1.0 to standard output and writes no files. Not with `--json` or `--report` |
| `--group-by <n\|glob>` | What a folder is for the counts: the first n folders of a path (default 1), or a pattern such as `apps/plugins/*` |
| `--write-baseline <file>` | Write today's counts and finding keys to this file, as well as the usual output |
| `--baseline <file>` | The baseline to compare with. Needs `--ratchet` |
| `--ratchet` | Print only findings that are new since the baseline, and exit 1 if there are any, or if a folder and kind count went up. Needs `--baseline`. |
| `--help` | Print the usage |

Exit codes: 0 done, 1 blocked by `--fail-on` or by the ratchet, 2 a setup problem such as a bad settings file or a missing baseline.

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

## Host overrides

A design system holds a component's look in one place. Your own stylesheet can still restyle a component, or change a token, from outside it, and a check of the design system never sees that CSS. The `overrides` kind reports it. Tell the scan what to look for:

```json
{
  "overrides": {
    "elementPrefix": "acme-",
    "classPrefixes": ["acme-"],
    "settings": ["--acme-brand", "--acme-tap-min"],
    "allow": [{ "selector": "acme-dialog acme-close", "reason": "The legal dialog needs a larger target until the system has a step for it." }]
  }
}
```

A rule is reported when it targets an element or a class with those prefixes, or sets one of the named tokens, outside your token files. The scan reads stylesheets (`.css`, `.scss`), `<style>` elements, CSS in template strings (`styled.div`...``, `css`...``), style attributes and props, and Tailwind classes such as `[--acme-brand:red]` and `[&_acme-close]:p-2`. Each finding names the place and says to set it in your token files or your component library.

- `overrides.allow`: rules you keep on purpose. Each has a `selector` (as written, or a token name), a `file` pattern, or both, and always a `reason`. They are counted as allowed, not as drift, and listed under `allowedOverrides` in the JSON.
- `overrides.skip`: files left out, such as written-out files of the design system.
- With no prefixes and no token names, nothing is reported for this kind.

`--fail-on overrides` blocks them in CI.

## Use it as a ratchet in CI

A ratchet lets a team keep today's drift and block new drift. Write a baseline once, commit it, and fail the build only for findings the baseline does not hold. When drift is paid down, write the baseline again to lock the gain in.

```sh
npx @inregisterai/scan src --no-report --write-baseline drift-baseline.json   # once, then commit the file
npx @inregisterai/scan src --no-report --baseline drift-baseline.json --ratchet   # in CI
```

A GitHub Actions step is the second command on its own:

```yaml
- run: npx @inregisterai/scan src --no-report --baseline drift-baseline.json --ratchet
```

The ratchet prints only the findings that are new, each with what to do instead, then any folder and kind count that went up. It exits 1 when there is anything new. When there are fewer findings than the baseline, it exits 0 and says how many fewer, and that `--write-baseline` locks the gain in. `--fail-on` still works beside it, for kinds that must always be at zero.

The ratchet is strict. It fails when a folder and kind count goes up, or when any finding has a key the baseline does not hold. So a finding you edit, or move into another function, counts as new. Fix it, or write the baseline again.

### Keys

Every finding has a `key`, a short hash that stays the same when code moves. It is made from the kind, the file, the name of the nearest function, component or class declared at the start of a line above it, the finding's own line with its spaces collapsed, and a number that tells repeats of the same four apart by order. No line number goes in, so moving a block of code, adding lines above it, or changing line endings changes no key. Editing the finding's own line, renaming its function, or moving it to another file does. If two identical findings sit in one function, removing the first gives the second the first's key, so the ratchet sees one fewer finding, never a pass for added drift.

### The baseline file

```json
{ "version": 1, "groupBy": "1", "counts": { "src": { "hand-rolled-control": 4 } }, "keys": ["0a1b2c3d4e5f6071"] }
```

Counts are by folder and kind, and keys are sorted, so a diff of the file reads well. A ratchet counts folders the way its baseline did. `--group-by` against a baseline written with another value exits 2.

### Folders

`--group-by <n>` counts a folder as the first n folders of a file's path (default 1). A file at the top of the scanned folder is in `.`. `--group-by <pattern>`, such as `apps/plugins/*`, groups a file under a matching folder by that folder (`apps/plugins/billing`), and any other file by its first folder. The settings file can set `groupBy` too. The health report shows a findings-by-folder table.

### Code scanning (SARIF)

`--format sarif` prints SARIF 2.1.0 to standard output and writes no files, so GitHub code scanning can show findings inline. Each result carries the key as a fingerprint, so a finding keeps its identity when its line moves. File paths are from the scanned folder, so scan from the repository root (`.`) for GitHub to place them.

```yaml
- run: npx @inregisterai/scan . --format sarif > drift.sarif
- uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: drift.sarif
```

`--format` takes `text` (the default), `json` (the same as `--json`) or `sarif`. `sarif` cannot be combined with `--json` or `--report`.

### Likely copies without noise

Two settings make that kind steadier for a ratchet. `copies.minWords` is the smallest piece compared, in code words (default 60), so raise it to leave out small pieces that look alike by chance. `copies.sameFolderOnly` (default false) compares only pieces in the same folder, using the `--group-by` folders.

## JSON output

`--json` prints one object. Its shape is versioned by `formatVersion`. Within a version, fields are only ever added, never renamed or removed.

```json
{
  "formatVersion": 1,
  "folder": "src",
  "filesRead": 120,
  "findings": [
    { "kind": "typed-in-colour", "file": "Screen.tsx", "line": 3, "what": "A colour typed in: #ff0000.", "instead": "Use the token --color-danger. It is the closest one in your token files.", "key": "0a1b2c3d4e5f6071", "folder": "." }
  ],
  "counts": { "hand-rolled-control": 4, "typed-in-colour": 12, "typed-in-words": 30, "hand-written-call": 2, "likely-copy": 1, "accessibility-gap": 3, "overrides": 0 },
  "fromSharedList": 0.62,
  "colours": { "distinct": 9, "nearIdenticalGroups": 2 }
}
```

| Field | Meaning |
|---|---|
| `formatVersion` | The version of this shape. It is 1 |
| `folder` | The folder that was scanned, as given |
| `filesRead` | How many source files were read |
| `coverage` | What the scan understood: `read` (files by ecosystem), `lowConfidence[]` and `skipped[]`, each with `file`, `ecosystem` and `reason`. A zero in a listed file is not a clean result |
| `findings[]` | Every finding: `kind`, `file` (from the scanned folder), `line` (from 1), `what` happened and what to do `instead`, a stable `key`, and the `folder` it counts under |
| `counts` | The number of findings of each kind. Every kind is present, at 0 when there are none |
| `fromSharedList` | Of the controls and sections on screen, the share that come from your shared components, from 0 to 1 |
| `colours` | Distinct colours typed in, and how many groups of near-identical ones there are |
| `allowedOverrides[]` | Host rules your settings keep on purpose: `file`, `line`, `selector` and `reason`. Left out when there are none |
| `apiTools[]` | The tools seen reaching a backend, such as `axios` or `RTK Query`. Left out when none is seen |

The kinds are `hand-rolled-control`, `typed-in-colour`, `typed-in-words`, `hand-written-call`, `likely-copy`, `accessibility-gap`, `overrides`, `hand-rolled-overlay` (a dialog put on screen by hand), `hand-rolled-behaviour` (Escape, arrow or Tab keys handled in code), `local-ui-state` (open, shown or selected state held by hand) and `hand-formatted-value` (money, numbers, dates or lists formatted in code, digits chosen with `toFixed`, or a unit such as `%`, `$` or `h` joined to a value by hand).

## Ecosystems

The scan reads the same controls the same way in React, Vue, Svelte, Astro, Angular (files and inline templates), Lit, plain HTML, htmx, Stimulus, Alpine, Livewire, Blade, PHP, Twig, Jinja, Nunjucks, Liquid, ERB, EJS, JSP, Handlebars, Go templates, Razor, Blazor and Phoenix HEEx. Template syntax is read as opaque holes in HTML. Files it has no reader for (Pug, Haml, Slim, FreeMarker, Velocity, MDX, Marko) and files it read with doubt are listed under `coverage` in `findings.json`, in `findings.md`, in the report and in the summary, so a zero is never silent.

## Licence

Apache-2.0. Made by [InRegisterAi](https://www.inregisterai.dev).
