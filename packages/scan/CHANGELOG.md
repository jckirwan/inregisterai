# Changelog

## 0.5.0 - 2026-12-27

### Fixed

- A report read through a pipe, such as `| head` or another program, arrives whole. It could be cut short.
- The `inregister` preset reads the base settings under a definition that names no library.
- Words arrive as the page shows them: `Here&apos;s` is "Here's", not "Here s", and `&amp;` is `&`.

### Added

- The summary, the report and `findings.json` (`apiTools`) name the ways the code reaches its backend and signs people in, such as axios, TanStack Query or MSAL. It adds no finding and changes no count.
- An address in any output holds no name and password, and no value of a query field: `?page=2` is written `?page=...`. A part of its path that looks like a key is written as `...`.
- The scan reads files and runs nothing of the project it reads. When the shared list is missing, it says to run `generate`.
- A second scan of a site does not read the first scan's report.
- `hand-formatted-value` reports more formatting done by hand: digits chosen with `toFixed` or `toPrecision`, items joined with `join(", ")`, and a unit joined to a value by hand (a template that ends a value with `%`, `h`, `min`, `k` or `M`, a currency sign before it or a currency code after it, `+ '%'`, or English ordinal endings). A percent or unit on a line that sets a size in a style, such as `width: ${p}%`, is left alone.
- The advice for `hand-formatted-value` names the formatter to use, read from the pattern and from the options of `Intl.NumberFormat`: money for a currency, percent, compact, relative time, list, ordinal, or number. Dates keep the general advice. The generic preset says the job in plain words, such as "sums of money".
- A native `<select>`, `<textarea>`, checkbox, radio, range, file, colour, date or time field built by hand names the shared piece to use, when the settings name one for the new roles (`select`, `text-area`, `checkbox`, `radio`, `slider`, `file-field`, `colour-field`, `date-field`, `time-field`).

### Changed

- An empty element with only a click handler, and nothing a person could see or reach, is a container that catches clicks from inside it. It is no longer reported as a control built by hand.
- The `inregister` preset reads atoms from `atoms/` (and `library/atoms/`) as well as the old `blocks/` folder (record 0066), labels a company's composites as `block`, and on a tie prefers the composite that holds the other (`holds` in the shared list).

`findings.json` only gains values, so `formatVersion` stays 1.

## 0.4.0 - 2026-12-15

### Added

- The scan reads any frontend ecosystem the same way. Angular templates (`.html` files and inline `template:`), Svelte, Astro, Lit's `html` tag, Blade (with Alpine and Livewire), PHP, Twig, Jinja, Nunjucks, Liquid, ERB, EJS, JSP, Handlebars, Go templates, Razor, Blazor and Phoenix HEEx are read, and htmx and Stimulus attributes count as event handlers. Template syntax (`{{ }}`, `{% %}`, `{# #}`, `<?php ?>`, `<% %>`, `${ }`, `@if (...) { }`) is treated as opaque and the HTML around it is read.
- A table of file endings, event spellings, bound attributes and structural names, in `ecosystems.ts`. A new ecosystem is new rows.
- `overrides.locked`: settings of a component its owner locked, each with the reason, by outer component and the setting named in `overrides.parts`. A host rule that reaches an inner component through a locked setting is told it is locked and why, and to keep the look or ask the owner to lift the lock, instead of being told to set it. A preset sets it; it is empty by default.
- The `inregister` preset reads handles and locks (0053). A composition that names a part with `handle` is reached as `<handle>.<setting>` on its use, so the fix for `ir-size-picker ir-close-button { --tap-min: 44px }` is to set `choice.tap` on the size-picker use. A setting the application owner locked in `locks.json` is flagged with the owner's reason instead. A handle wins over a card's `passes`, which it replaces. A setting the composition ties to a part's id is never offered. This is a minor version.
- `coverage` in `findings.json` (a new field, so `formatVersion` stays 1), a "What was read" section in `findings.md`, a coverage panel in the report, and a note in the summary: files read by ecosystem, files read with low confidence, and files skipped (Pug, Haml, Slim, FreeMarker, Velocity, MDX, Marko, and files that say they are generated), each with a reason. A scan no longer reports a bare zero for files it did not understand.

### Fixed

- A tag with an attribute such as `(click)`, `[attr.x]` or `*ngIf` was not read at all, so an Angular template scored 0 controls. Every attribute name a template can have is now read.
- A bound attribute counts as the attribute it binds. `:aria-label`, `[attr.aria-label]` and `x-bind:aria-label` label a field, and `routerLink` gives a link an address.
- `<ng-container>`, `<ng-template>`, `<ng-content>`, `<template>` and `<slot>` are never counted as controls.

### Changed

- A host rule that reaches a component through the one that draws it, such as `ir-dialog ir-close-button`, now names the setting of the outer component that sets the inner one, when the preset knows it (`overrides.parts`). The `inregister` preset reads it from each block's `passes`, so the fix for `ir-dialog ir-close-button { --tap-min: 44px }` is to set `closetap` on the dialog use. Without it the fix is as before.
- The `inregister` preset no longer reads a card's `passes`, which is retired (0053). It reads the parts a composition names with `handle`, and the settings a composition hands on to a part, such as the dialog's `closetap`, so the fix for `ir-dialog ir-close-button` is unchanged.

## 0.3.0 - 2026-12-14

### Added

- A new kind of finding, `overrides`: host code that restyles a shared component, or sets a design token, from outside the place that holds it. It reads stylesheets (`.css` and `.scss`, with nesting), `<style>` elements, CSS in template strings (`styled`, `css`, `createGlobalStyle`), style attributes and props, and Tailwind arbitrary properties and variants. It reports a rule that targets an element or a class with a prefix you name, or that sets a token you name, and each finding has a key, a place and a fix. A preset can also name the settings a use of a component takes (`overrides.pieces` and `overrides.useSettings`), so the fix can say which one does the job.
- Settings: `overrides.elementPrefix`, `overrides.classPrefixes`, `overrides.settings`, `overrides.skip`, and `overrides.allow`, a short list of selectors or files kept on purpose, each with a written reason. What is allowed is counted as allowed, not as drift, and is listed in `findings.json` as `allowedOverrides` (a new field, so `formatVersion` stays 1), in `findings.md` and in the summary.
- `--fail-on overrides`, and the new kind is counted in the health report, SARIF, the ratchet and `--group-by` like the others.
- The `inregister` preset names the `ir-` element and the `ir-` and `ir:` classes, reads the brand setting names and the settings of each block from the definition, and leaves its own written-out files (`inregister` and `generated` folders) out.

### Changed

- `.scss` files are read, for colours and for host overrides.
- `counts` in `--json` holds `overrides`, at 0 when there are none. A tool that reads `counts` by kind must accept the new key.

## 0.2.0

### Added

- A ratchet for CI. `--write-baseline <file>` saves today's counts and finding keys. `--baseline <file> --ratchet` then prints only the findings that are new and exits 1 if there are any, or if a folder and kind count went up. Drift you already have is kept, and new drift is blocked.
- A stable `key` on every finding. It is a short hash that stays the same when code moves, so a baseline survives added lines and moved blocks.
- `--format <text|json|sarif>`. `sarif` prints SARIF 2.1.0 for code scanning, with the key as each result's fingerprint.
- `--group-by <n|glob>` and the `groupBy` setting, which say what a folder is for the counts. The report gains a findings-by-folder table.
- `findings.json` gains `key` and `folder` on each finding. This only adds fields, so `formatVersion` stays 1.
- Settings: `copies.sameFolderOnly` compares likely copies only within one folder, and `words.translatedCalls` names functions whose result is already translated, so text inside them is not counted as typed-in words.
- A preset can name settings that only hold a default (`tokens.defaults`) and folders to leave out of colour and copy checks.

### Changed

- Colours: a colour inside a custom property definition (`--ink: #121114;`) is a token being made, not a colour typed in. Tailwind palette classes such as `text-cyan-700`, `bg-black/70` and `hover:text-white` now count as colours typed in.
- Tied tokens: when two settings are equally near a typed-in colour, a colour setting comes first, then a setting the brand files set themselves over one that only holds a default, then a setting at rest over one for a state (hover, pressed, active). Print-only values are never offered for a colour typed in for the screen.
- Words: a lone name written on screen, such as `GitHub`, now counts as typed-in words when it sits in a word attribute or in JSX text. Text inside a call to a translated function is skipped, and such a call no longer makes two components look alike.
- Headings built by hand are reported with the shared heading to use whenever the settings name one.
- A vendored copy of a shared release kept at `vendor/inregister` is not read as the app's own code.
- Noise: fewer reports in a converted app's brand files, in translated ternaries and in registered blocks.
- Exit codes: 1 now also means the ratchet blocked the run. 2 also covers a missing or mismatched baseline.
- The README on the npm page links to the repository and its issues, and to a sample report.
