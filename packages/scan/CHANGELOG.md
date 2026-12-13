# Changelog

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
