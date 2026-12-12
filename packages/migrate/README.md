# migrate

Two tools built on a drift scan's `findings.json`. The decisions are in [0026](../../docs/decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md) and [0029](../../docs/decisions/0029-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md). The guide is [docs/migrating.md](../../docs/migrating.md).

```sh
bun packages/migrate/src/cli.ts draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--library-release <folder>] [--against <definition>] [--name <text>]
bun packages/migrate/src/cli.ts fix <findings.json> [--project <folder>] [--tokens <css> [--brand-css <brands.css>]] [--words <words.json> --word-call <name> [--word-from <module>]] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]
bun packages/migrate/src/cli.ts verify <before.json> <after.json> --keys <file>
```

Exit codes: 0 done, 1 `verify` found a change that did not clear its finding, 2 a setup problem.

The package never imports the scanner and never writes into the scanned project unless `fix --write` is given. The check is its only rulebook.
