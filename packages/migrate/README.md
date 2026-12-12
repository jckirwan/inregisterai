# migrate

Two tools built on a drift scan's `findings.json`. The decision is in [0025](../../docs/decisions/0025-migration-is-a-separate-tool-built-on-the-scan.md). The guide is [docs/migrating.md](../../docs/migrating.md).

```sh
bun packages/migrate/src/cli.ts draft <findings.json> --out <folder> [--project <folder>] [--tokens <css>] [--library <path>] [--against <definition>] [--name <text>]
bun packages/migrate/src/cli.ts fix <findings.json> [--project <folder>] [--tokens <css>] [--words <words.json> --word-call <name>] [--button <Tag> [--button-from <module>]] [--text-field <Tag> [--text-field-from <module>]] [--write] [--keys-out <file>]
bun packages/migrate/src/cli.ts verify <before.json> <after.json> --keys <file>
```

Exit codes: 0 done, 1 `verify` found a change that did not clear its finding, 2 a setup problem.

The package never imports the scanner and never writes into the scanned project unless `fix --write` is given. The check is its only rulebook.
