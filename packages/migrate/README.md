# migrate

Two tools built on a drift scan's `findings.json`, and one that reads a running site. The decisions are in [0026](../../docs/decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md), [0033](../../docs/decisions/0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md) and, proposed, [0037](../../docs/decisions/0037-capture-reads-the-rendered-site.md). The guide is [docs/migrating.md](../../docs/migrating.md).

```sh
bun packages/migrate/src/cli.ts draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--library-release <folder>] [--against <definition>] [--name <text>]
bun packages/migrate/src/cli.ts fix <findings.json> [--project <folder>] [--tokens <css>] [--brand-css <brands.css>] [--words <words.json> --word-call <name> [--word-from <module>]] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]
bun packages/migrate/src/cli.ts verify <before.json> <after.json> --keys <file>
bun packages/migrate/src/cli.ts capture <url> [--routes / /about ...] [--widths 390,1440 ...] [--out <folder>] [--library-release <folder>] [--base <definition>] [--name <text>]
```

Exit codes: 0 done, 1 `verify` found a change that did not clear its finding, or the `capture` brand draft still has an error, 2 a setup problem.

The package never imports the scanner and never writes into the scanned project unless `fix --write` is given. The check is its only rulebook.

`capture` lives in `src/capture/` and is loaded only when it is asked for, so `draft`, `fix` and `verify` never load a browser. It needs Chromium: `bunx playwright install chromium`. It writes `sections.json`, `styles.json`, `screens/<route>-<width>.png`, a draft definition in `brand/`, and `capture.md`. Defaults: route `/`, widths 390 and 1440, folder `capture`.
