# Scanning

The check reads a definition. The scanner reads **ordinary app code** and finds what should have come from the definition. Use it to see how far an app has drifted from the design system, and to stop new drift in a pipeline.

The code is in `packages/scan`. The scanner reads source files as text, with patterns. It is not a full parser, so it can miss things, and it reports what it can read.

It works on **any** codebase, not only InRegisterAi ones, and in any frontend ecosystem: see [What it reads](#what-it-reads). A settings file says what "shared" means in your codebase: your component package, your API layer and your colour tokens. See [Scan a codebase that is not InRegisterAi](#scan-a-codebase-that-is-not-inregisterai).

[See a sample report](https://www.inregisterai.dev/scan/sample/): what `npx @inregisterai/scan` writes for a made-up app, with the kinds of finding a generic app shows in it (not host overrides, which need a design system's element or setting names). The site build makes it again on every deploy, from `apps/messy-app` and the settings in `packages/scan/test/fixtures/sample-settings/`.

## Run it

Outside this repo, run the published package with Node 22 or later. It needs no install:

```sh
npx @inregisterai/scan <folder>
```

In this repo:

```sh
bun run scan <folder> [--config <file>] [--preset <name>] [--definition <dir>] [--copy-threshold <0-1>] [--report <file.html>] [--json] [--format <text|json|sarif>] [--fail-on <kind,...>] [--group-by <n|glob>] [--write-baseline <file>] [--baseline <file> --ratchet]
```

| Option | What it does |
|---|---|
| `<folder>` | The app code to read. Required. Only one folder at a time |
| `--config <file>` | The settings file. Without it, the scanner looks for `drift-scan.config.json` in the folder, then in the current folder |
| `--preset <name>` | `inregister`, `generic-react`, or the path of a preset JSON file. It wins over the preset the settings file names |
| `--copy-threshold <0-1>` | How alike two pieces of code must be to count as a likely copy. The default is 0.35 |
| `--definition <dir>` | The definition to check the app against. It makes the advice exact: the closest brand setting for a colour, the contract call for a hand-written request. Run from the InRegisterAi repository, it also runs the definition's own check and prints the result |
| `--report <file.html>` | Write only the health report, to this file. Without it, a plain scan writes `drift-scan/index.html`, `drift-scan/findings.md` and `drift-scan/findings.json` in the current folder |
| `--no-report` | Write no files. Not with `--report` |
| `--json` | Print the whole result as JSON instead of text. No report is written unless `--report` is given. See [The JSON output](#the-json-output) |
| `--help` | Print the usage and exit 0 |
| `--fail-on <kinds>` | Exit 1 when any of these kinds of finding is present. A comma-separated list of the kinds below. An unknown kind exits 2 |
| `--format <text\|json\|sarif>` | `json` is the same as `--json`. `sarif` prints SARIF 2.1.0 to standard output and writes no files. Not with `--json` or `--report` |
| `--group-by <n\|glob>` | What a folder is for the counts: the first n folders of a path (default 1), or a pattern such as `apps/plugins/*` |
| `--write-baseline <file>` | Write today's counts and finding keys to this file, as well as the usual output |
| `--baseline <file>` | The baseline to compare with. Needs `--ratchet` |
| `--ratchet` | Print only findings that are new since the baseline, and exit 1 if there are any, or if a folder and kind count went up. Needs `--baseline`. See [Use it as a ratchet in CI](#use-it-as-a-ratchet-in-ci) |

Which preset is used:

1. With a settings file, or `--preset`, the preset it names. A settings file that names none uses `generic-react`.
2. Otherwise, with `--definition`, or when `generated/registry/shared-list.json` exists in the current folder, the `inregister` preset. It needs the shared list. It looks in the current folder and beside the definition, and otherwise reads the cards of the definition folder (its blocks, compositions, pages, library and `registerFrom` folders), so `--definition` alone is enough.
3. Otherwise `generic-react`, with nothing set as shared. The scan says so on its first line.

Try it on the made-up app in `apps/messy-app`:

```sh
bun run scan apps/messy-app --definition definition
```

```text
InRegisterAi scan of apps/messy-app
Files read: 17
From the shared list: 0% of 50 controls and sections on screen

    50  Controls built by hand
   114  Colours typed in  (68 distinct, 15 groups of near-identical ones)
    74  Words typed in
    10  Backend calls written by hand
     3  Likely copies
    21  Accessibility gaps
     1  Host overrides

The definition's own check: 0 errors, 0 warnings

Top findings
  src/components/BillingBanner.tsx:10  A button built by hand: <button>.
      Use the button block.
  src/App.tsx:17  A colour typed in: #f5f6fa.
      Use the setting --color-surface. It is the closest one in the brand files.
  src/components/BillingBanner.tsx:8  Words typed into the screen: "Your trial ends in days. Upgrade now to keep your team's ...".
      Put the words in the words files and use them by key.
  src/components/InviteModal.tsx:8  A backend call written by hand with fetch: POST /api/v2/team/invitations.
      Use the call team.invite from the contract layer.
  src/components/PricingCards.tsx:14  PricingCards in src/components/PricingCards.tsx is 59% the same as PlanCards in src/components/PlanCards.tsx.
      Use the plan-card composite from the shared list in both places.
  src/components/Header.tsx:11  An image with no description.
      Add a short description in alt, or an empty alt if it is only decoration.
  src/styles/globals.css:2  Host CSS restyles the button block from outside the definition: ir-dialog ir-button sets --tap-min.
      The button here is drawn by the dialog block. To change --tap-min for it alone, set closetap on the dialog use, to compact or roomy. Or set --tap-min in the brand file, to change it for every block.
  ...
```

Do not copy anything from `apps/messy-app`. It is written to drift on purpose.

## What it finds

| Kind (for `--fail-on`) | What it is |
|---|---|
| `hand-rolled-control` | A control built by hand: a raw `<button>`, an `<a>` or `<span>` styled as one, a click handler on something that is not a control. The advice names the block to use |
| `typed-in-colour` | A colour written into the code, or picked with a Tailwind palette class such as `text-cyan-700`, `bg-gray-200` or `bg-black/70`. A colour that defines a custom property (`--ink: #121114;`) is a token, not drift. The advice names the nearest brand setting. When several are equally near, a setting the brand files set themselves wins over an optional one left at its default, and a setting at rest wins over one for hover or press. The report also counts how many are distinct and how many groups are nearly identical |
| `typed-in-words` | Words typed between tags, including short labels, names such as GitHub, and the words in `alt`, `title`, `label` and `placeholder`, on any element. The advice: put them in the words files and use them by key |
| `hand-written-call` | A backend request written by hand with `fetch` or `axios`. The advice names the contract call that matches its method and path |
| `likely-copy` | A component that is mostly the same as another, with the percentage. The advice names the composition on the shared list that does that job |
| `accessibility-gap` | Things such as an image with no description, or a click handler on an element a keyboard cannot reach |
| `overrides` | The site's own code restyles a shared block, or sets a brand setting, from outside the definition. See [Host overrides](#host-overrides) |
| `hand-rolled-overlay` | A dialog or modal put on screen by hand: a portal, `aria-modal`, the `dialog` role, a `<dialog>` element or `showModal`. The advice: use a composition on the overlay stack, which owns whether it is open, Escape, focus and the page behind |
| `hand-rolled-behaviour` | The Escape key, the arrow keys or the Tab key handled in code. The advice names the behaviour that does the job: `dismiss`, `roving-focus` or `trap-focus` |
| `local-ui-state` | State for what is open, shown, selected or current, held in a state hook or a Vue ref. The advice: declare it under `local` in a composition |
| `hand-formatted-value` | Money, numbers, dates or lists formatted in code: `Intl` or `toLocaleString` and its kin, digits chosen with `toFixed` or `toPrecision`, items joined with `join(", ")`, or a unit joined to a value by hand (a template that ends a value with `%`, `h` or `k`, starts it with `$`, or adds an English ordinal ending). A percent or unit on a line that sets a size in a style is left alone. The advice names the formatter that does the job, such as `money` or `duration` ([0067](decisions/0067-formatters-by-name-in-the-content-layer.md)); with the generic preset it names the job in plain words |

The line "From the shared list" is the share of controls and sections on screen that come from the shared list, out of those it found.

## Host overrides

The check reads the definition and never sees the site's own CSS. So a site can restyle a block, or change a brand setting, from outside the one place that holds it, and nothing says so. A global rule such as this passes the check and looks right on screen:

```css
ir-dialog ir-button { --tap-min: 44px; }
```

It is drift all the same: the next writer cannot see it, the floors never measured it, and the registry does not hold it. The `overrides` kind reports it, in the site's own code, when a rule, style or class:

- targets an `ir-` element, or a part of one (`ir-dialog::part(title)`), or a class that starts with `ir-` or `ir:`; or
- sets a brand setting the definition knows by name (`--tap-min`, `--color-action`, `--radius-card`, `--space-3`, `--print-ink` and the rest), from a rule that is not a brand file.

It reads stylesheets (`.css` and `.scss`, with nesting and `@media`), `<style>` elements in `.html` and `.vue` files, CSS in template strings (`styled.div`...``, `css`...``, `createGlobalStyle`...``), style attributes and `style` props, and Tailwind utility classes: an arbitrary property such as `[--tap-min:44px]`, or an arbitrary variant that reaches a block such as `[&_ir-close-button]:p-2`. It reads rules as text, so a rule made up at run time is not seen. A rule that only reads a setting (`var(--tap-min)`) is not drift.

Each finding gives the place and a fix that names the right way. For a block, the fix names the setting of a use that does the job, read from the block's card: `tap` for `--tap-min`, `padding`, `round` for `border-radius`, `gap`, `size`, `weight`, `tracking`, `leading`, `face`, `case`, `align` and `tone`, with the steps it takes. When the rule reaches a block through the composition that holds it, which a page cannot reach on its own, a composition that hands one of its own settings on to the part names that setting: `closetap` on a dialog or a drawer for `ir-dialog ir-close-button`, `toggletap` on a sidebar, `movetap` on a sortable list, `buttontap` on a popover, `tap` on a lightbox. When the outer block is a composition that names the part with a `handle` and sets nothing on it, the fix names the handle setting instead, such as `choice.tap` on a select-field use ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). When the application owner locked that setting in `locks.json`, the finding says so, with the owner's reason, and does not offer it. Anything else, or a setting the block does not take, is sent to the one brand. For a brand setting set from outside, the fix is to set it in the brand file. One rule that targets a block is one finding, whatever it sets. A brand setting set in a rule that targets no block is one finding for each setting. The advice needs `--definition`, which supplies the block cards and the setting names. Without one, the scan still finds rules that target `ir-` elements and classes, and names the brand settings it can read, but names no setting of a use.

### Keep one on purpose

A site may keep a host rule on purpose, written down. `overrides.allow` in the settings file is a short list. Each entry names a `selector`, a `file`, or both, and always gives a `reason`:

```json
{
  "overrides": {
    "allow": [
      { "selector": "ir-dialog ir-button", "reason": "The legal dialog needs a 48px close target until the brand has a step for it." },
      { "file": "src/legacy/**", "reason": "Old pages, removed when the new checkout ships." }
    ]
  }
}
```

A `selector` is the selector as it is written in the site's code (spaces do not matter), or a setting name such as `--tap-min`, which keeps every rule that sets it. A `file` is a pattern from the scanned folder. With both, a rule must match both. An entry with no reason, or with neither a selector nor a file, is a setup problem (exit 2). What an entry keeps is counted as allowed, not as drift: it is not in `counts`, `findings` or the ratchet, and `findings.json` lists it under `allowedOverrides` with its reason, `findings.md` under "Kept on purpose", and the text output and the report give the number.

### What it leaves out

- The release's own written-out files are not the site's code. The `inregister` preset skips any folder named `inregister` (such as `src/inregister` and `vendor/inregister`) and `generated`, and any file the product marked as written out. `overrides.skip` replaces that list.
- The brand files and token files (`tokens.css`) are where settings belong, so they are not read for this kind.

### For other design systems

The core knows no design system. A settings file or a preset gives it the names:

| Key | What it does |
|---|---|
| `overrides.elementPrefix` | An element prefix, such as `acme-`. A rule that targets an element with it is an override. `null` for none |
| `overrides.classPrefixes` | Class prefixes, such as `["acme-"]` |
| `overrides.settings` | Brand setting names that no rule outside the brand files may set, such as `["--acme-brand"]` |
| `overrides.skip` | File patterns left out of this kind |
| `overrides.allow` | Rules kept on purpose, as above |

The advice names a setting of a use only when a preset gives it (`inregister` does). Otherwise it sends the fix to your token files and your component library.

Use `--fail-on overrides` to block new ones, or the ratchet to block new ones and keep today's.

## The health report

```sh
bun run report
```

This runs `generate`, scans `apps/messy-app` against `definition`, and writes `generated/health-report.html`. Open the file in a browser. It is one self-contained page with these parts: the buttons built by hand, the colours typed in (grouped by how close they are), the likely copies, the definition's own check, what to do next, and how the numbers are worked out.

For your own app, a plain scan writes the report to `drift-scan/index.html` in the current folder. Next to it go `findings.md`, every finding grouped by file for a person or an AI tool to work through, and `findings.json`, the same data as `--json`. `--report` writes only the report, to the file you name:

```sh
bun run scan path/to/your/app --definition definition --report health-report.html
```

The React demo's build also writes a health report of `apps/messy-app` to `apps/react-demo/dist/health-report.html`, and the sample report (generic preset, `packages/scan/test/fixtures/sample-settings/drift-scan.config.json`) to `apps/react-demo/dist/scan/sample/index.html`. `vercel.json` serves `/scan/sample` ahead of the single-page fallback.

## Use it in a pipeline

Stop new drift by failing the build on the kinds you have cleaned up:

```sh
bun run scan src --definition definition --fail-on hand-rolled-control,typed-in-colour,hand-written-call
```

```text
Blocked. Found: 50 controls built by hand, 114 colours typed in.
```

The exit code is 1 when a listed kind has findings, and the message goes to standard error. Start with kinds that are at zero, and add more as you fix them. `--json` gives every finding as data for a script or an AI tool: each has `kind`, `file`, `line`, `what`, `instead`, `key` and `folder`.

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

### The JSON output

`--json` prints one object, versioned by `formatVersion`. Within a version, fields are only ever added, never renamed or removed; a rename or a removal raises the version.

| Field | Meaning |
|---|---|
| `formatVersion` | The version of this shape. It is 1 |
| `folder` | The folder that was scanned, as given |
| `filesRead` | How many source files were read |
| `coverage` | What the scan understood: `read` (files by ecosystem), `lowConfidence[]` and `skipped[]`, each with `file`, `ecosystem` and `reason`. A new field, so `formatVersion` stays 1 |
| `findings[]` | Every finding: `kind`, `file` (from the scanned folder), `line` (from 1), `what`, `instead`, `key` (stable when code moves) and `folder` (what `--group-by` says) |
| `counts` | The number of findings of each kind. Every kind is present, at 0 when there are none |
| `fromSharedList` | Of the controls and sections on screen, the share that come from the shared list, from 0 to 1 |
| `colours` | `distinct` colours typed in, and `nearIdenticalGroups` of near-identical ones |
| `allowedOverrides[]` | Host rules the settings file keeps on purpose: `file`, `line`, `selector` and `reason`. Left out when there are none |
| `apiTools[]` | The tools seen reaching a backend, such as `axios` or `RTK Query`. Left out when none is seen |

See also [accessibility](accessibility.md) for the gate that measures the blocks themselves.

## What it reads

The scanner reads markup in any frontend ecosystem the same way, so the same controls give the same answer. Template syntax is HTML with holes in it (`{{ }}`, `{% %}`, `{# #}`, `<?php ?>`, `<% %>`, `${ }`, `@if (...) { }`, `@Model.Value`). The reader treats each hole as opaque and reads the HTML around it.

| Ecosystem | File endings |
|---|---|
| React, JavaScript, TypeScript | `.tsx`, `.jsx`, `.js`, `.ts` |
| Vue, Svelte, Astro | `.vue`, `.svelte`, `.astro` |
| HTML, and what it is written in: Angular, htmx, Stimulus, Alpine | `.html`, `.htm` |
| Templates held in script: Angular `template:`, Lit's `html` tag | inside `.ts` and `.js` |
| Blade, PHP | `.blade.php`, `.php`, `.phtml` |
| Twig, Jinja and Django, Nunjucks, Liquid | `.twig`, `.jinja`, `.jinja2`, `.j2`, `.njk`, `.liquid` |
| ERB, EJS, JSP | `.erb`, `.ejs`, `.jsp` |
| Handlebars, Mustache, Go templates | `.hbs`, `.handlebars`, `.mustache`, `.gohtml`, `.tmpl` |
| Razor, Blazor | `.cshtml`, `.razor` |
| Phoenix HEEx | `.heex`, `.leex`, `.eex` |

What an event or a bound attribute looks like is a table in `packages/scan/src/ecosystems.ts`, one row for each spelling: `onclick`, `@click`, `v-on:click`, `(click)`, `on:click`, `x-on:click`, `wire:click`, `phx-click`, `@onclick`, `hx-get` and its relatives, Stimulus `data-action="click->menu#open"`, the same for key events, and bound names such as `[attr.aria-label]`, `:aria-label` and `x-bind:aria-label`. Adding an ecosystem is adding rows. Structure is never a control: `*ngIf`, `v-if`, `x-show`, `ng-container`, `ng-template` and `<template>` add no finding.

A file ending the scanner has no reader for (Pug, Haml and Slim, FreeMarker and Velocity, MDX, Marko) is listed as skipped. A scan never reports a bare zero for files it did not understand.

### Coverage

`findings.json` has a `coverage` object, `findings.md` has a "What was read" section, and the report and the text output say the same. It lists the files read by ecosystem, the files read with low confidence (a tag that could not be read, template syntax that was never closed, markup with no readable tag), and the files not read at all, each with a reason. A count of zero in a listed file is not a clean result.

## How the code reaches its backend

The report has one line, such as `Ways of reaching a backend seen: axios, TanStack Query.` It comes from imports and a few plain uses: RTK Query, Redux thunks, Apollo Client, urql, graphql-request, axios, TanStack Query, SWR, ofetch, Pinia stores that fetch, Inertia, Laravel, the Sanctum cookie call, the WordPress REST API and sign-in libraries. For Laravel, a `composer.json` in the scanned folder or the one above is read, and only the names under its `require`. The line adds no finding and changes no count.

Vue files are read whole, so a `fetch` or `axios` call in `<script>` is reported like any other.

A finding never holds a name and password in an address, a value in its query or after its `#`, or a part of a path that looks like a key (a long mix of letters and numbers that is not a slug). Each is written as `...`, and the names stay.

A scan reads files. It runs nothing from the project it reads.

## Scan a codebase that is not InRegisterAi

Put `drift-scan.config.json` in the folder you scan. Every key is optional, and paths are read from the file's own folder.

```json
{
  "preset": "generic-react",
  "include": ["src/**"],
  "exclude": ["src/dev-tools/**"],
  "scaffolds": ["bootstrap.tsx", "setupTests.ts"],
  "shared": {
    "packageExports": [{ "entry": "../ui/src/index.ts", "importPath": "@acme/ui", "composites": "../ui/src/composites/*/index.tsx" }],
    "importSources": ["@acme/icons", "!@acme/ui/testing"],
    "roles": { "text-field": "TextInput" }
  },
  "contract": {
    "markers": [".injectEndpoints(", ".enhanceEndpoints(", "createApi("],
    "allowCalls": ["https://www.youtube.com/oembed*"]
  },
  "tokens": { "css": ["../tokens/*.css"], "maxDistance": 25 },
  "copies": { "threshold": 0.35, "minWords": 60, "maxShingleUnits": 40, "sameFolderOnly": false }
}
```

| Key | What it does |
|---|---|
| `preset` | The preset laid under this file: `generic-react` (the default), `inregister`, or the path of a preset JSON file |
| `include`, `exclude` | File patterns, from the scanned folder, with `*`, `**`, `?` and `{a,b}`. A name with no wildcard, such as `src/dev`, covers everything under it. The scan warns when `include` matches no files. `exclude` is the ignore list: name a folder such as `third-party` to leave it out. Tests, stories, mocks, fixtures, `coverage`, `dist`, `generated`, `.d.ts` files and a vendored release at `vendor/inregister` are always skipped |
| `scaffolds` | File names a generator stamps into every package. They are read, but never reported as likely copies |
| `shared.packageExports` | A component package. Every component its entry file exports counts as shared, following relative `export *` and `export { } from`. Types are left out. The entry may be a folder that holds an `index` file. Files that `composites` matches add composites, imported from `<importPath>/composites/<folder>` |
| `shared.importSources` | Module names whose imports are shared, with `*`. A name with no wildcard covers its subpaths too, so `@acme/ui` covers `@acme/ui/button`. A leading `!` leaves one out. Package import paths count already |
| `shared.list` | An explicit list of `{ name, purpose, level, importPath }`, or the path of a JSON file holding one |
| `shared.roles` | Which component is the button, the text field, the heading, the card, the select, the text area, the checkbox, the radio, the slider, or the file, colour, date or time field, when it is not called by the usual name (`Button`, `TextField`, `TextInput`, `Input`, `Heading`, `Card`, `Select`, `TextArea`, `Checkbox`, `Radio`, `Slider` and so on). A native field with no such component is told that no block does it yet |
| `contract.markers` | A file holding one of these is your API layer. It is never reported for calls written by hand, and its RTK Query endpoints are read, so a hand-written call is told which hook to use |
| `contract.calls` | Known calls, `{ name, method, path, hook }`, or the path of a JSON file holding them |
| `contract.allowCalls` | Address patterns that are never reported, for third-party and dev-server calls |
| `tokens.css` | CSS files, or folders of them, holding custom properties. A typed-in colour is told the nearest token. Within a file the first value of a name wins, so a `.dark` block does not replace the light theme. These files are never reported themselves, and the scan warns when a pattern matches no file |
| `words.attributes` | The attributes whose text counts as words on screen |
| `words.translatedCalls` | Function names whose result is already translated, such as `t`. Text inside a call to one, in any branch of a conditional, is not reported as typed-in words |
| `copies` | The likely-copy threshold, the smallest piece compared (in code words, `minWords`), how common a run of code can be before it stops counting as a sign of a copy, and `sameFolderOnly` to compare only pieces in the same folder |
| `overrides` | What counts as host code restyling the shared pieces, and which rules are kept on purpose. See [Host overrides](#host-overrides) |
| `groupBy` | What a folder is for counts and the ratchet: a whole number as text, or a pattern such as `apps/plugins/*`. Default `"1"` |

A tag counts as shared when the file imports it from a shared source, including `import X from`, `import { A as B }` and `import * as UI` with `<UI.Dialog>`. Any other component is the app's own, and is counted neither way.

Advice names the real thing: `Use Button from @acme/ui.` When nothing shared does the job, the advice says so: `Nothing in your component library does this yet. Add one there, then use it here.`

A colour inside a `var(--token, <colour>)` fallback is never reported. Utility classes such as `bg-card` are not read as cards.

### The report in your own brand

Under the generic preset, the health report is drawn in your codebase's colours and fonts. It takes them from the token files in `tokens.css`, by name: `primary` (or `brand`, `action`), `foreground` (or `text`), `background` (or `surface`), `secondary` (or `accent`), and `--font-*`. A colour is used only when the report stays easy to read with it, and the accent only when it stands out from the text colour and the primary. Without usable tokens, the report is plain. The report's footer says which tool made it.

## Presets

A preset is a settings file that others build on. Two ship with the scanner:

- **`inregister`** reads the definition: the shared list, the contract and the default brand's settings. It counts `ir-*` elements, `Ir*` components and the page renderer as shared, and uses InRegisterAi's words: blocks, brand settings, the contract layer. When a definition is read, it also leaves the definition's own files out of the colour findings, leaves `blocks` in the definition out of likely copies, counts every `ir-*` element as shared whether or not it is listed, and treats the result of `word(...)` as translated. It is written in code, in `packages/scan/src/presets/inregister.ts`, because it reads the definition's own files.
- **`generic-react`**, held in `packages/scan/src/config.ts`, is for a React app with one component package and RTK Query or `fetch`. It speaks of your component library, your token files, your translation files and your API layer.

### Write a preset

A preset is a JSON file with the same keys as `drift-scan.config.json`, plus two more:

| Key | What it does |
|---|---|
| `messages` | `generic` or `inregister`: which words the advice uses |
| `compositeMatch` | `all`: a composite is suggested only when every word of its name matches. `half`: half the words are enough |

A preset can name another preset, so a team can keep its rules in one file:

```json
{ "preset": "generic-react", "scaffolds": ["bootstrap.tsx"], "contract": { "markers": ["createApi("] } }
```

Then each app's settings file names it: `{ "preset": "../../scan-preset.json" }`.

## Speed

`bun run scan:bench` writes 1,500 made-up component files and times a scan of them. The target is under 2 seconds. Likely copies are found with an index of uncommon three-word runs, so the time grows with the size of the codebase, not its square.

## Publish the package

The scanner is published to npm as `@inregisterai/scan`: one bundled file for Node 22 or later, with no dependencies.

```sh
bun packages/scan/build.ts
cd packages/scan/dist
npm publish --access public
```

The version is set in `packages/scan/package.json`, `packages/scan/build.ts` and `SCAN_VERSION` in `packages/migrate/src/site.ts`. The order with the other two packages, and how to check each one landed, are in [the release steps](../.claude/skills/release-and-deploy/SKILL.md).

The build writes `packages/scan/dist` (not committed): `dist/cli.js`, `package.json`, the README from `packages/scan/README.md`, the `CHANGELOG.md`, and the licence. `packages/scan/test/npm.test.ts` builds it and runs it under Node.
