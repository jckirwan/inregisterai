# Migrating from a scan

You have scanned an app and want to try InRegisterAi. Two tools in `packages/migrate` use the scan's `findings.json` to get you started. They are separate from the scanner on purpose ([0025](decisions/0025-migration-is-a-separate-tool-built-on-the-scan.md)).

Scan first, with finding keys:

```sh
bun run scan apps/messy-app --json --no-report > findings.json
```

## Draft a definition

```sh
bun packages/migrate/src/cli.ts draft findings.json --out draft --project apps/messy-app \
  --library apps/messy-app/src/components --against definition
```

It writes a new folder. It never writes into the app, and refuses a folder inside it.

| In the draft | Comes from |
|---|---|
| `brands/draft.css` | The app's own token CSS (`--tokens`, or the `tokens.css` paths of `drift-scan.config.json`). Colours typed in with no name are listed, commented out, for you to name |
| `words/en.json` | Words typed into screens, with keys like `invite-modal.send-invite`. Words the scan cut short are left out |
| `blocks/*.json` | The shared library's exports (`--library`, or the config's package entries). Each is matched with `find` against `--against`: matched (no card), probable (a card that says what it looks like), or new |
| `contract/calls.json` | RTK Query endpoints in the source, and calls the scan found written by hand |
| `TODO.md`, `todo.json` | The check's refusals on the draft, most findings first. Each item points at real findings |

The draft will not pass the check yet. The to-do list is the way there.

## Fix what has one right answer

```sh
bun packages/migrate/src/cli.ts fix findings.json --project apps/messy-app \
  --tokens apps/messy-app/src/styles \
  --words definition/words/en.json --word-call word \
  --button Button --button-from @acme/ui \
  --text-field TextField --text-field-from @acme/ui \
  --keys-out keys.json
```

It prints a diff and changes nothing. Add `--write` to change files. A change is made only when it is certain:

- A colour becomes `var(--setting)` only when exactly one setting has that colour, in a CSS value or as the whole quoted value of a property.
- Typed-in words become `{word('key')}` only when exactly one key has exactly those words and the key is plain (letters, digits, `.`, `_`, `-`). Needs `--word-call`.
- A raw `<button>` or `<input>` becomes the shared tag only when every attribute maps cleanly. A `className`, `style` or spread means it is left alone. Needs the tag.

Everything else is listed as left alone, with the reason, and stays in the report.

## Confirm with a re-scan

```sh
bun run scan apps/messy-app --json --no-report > after.json
bun packages/migrate/src/cli.ts verify findings.json after.json --keys keys.json
```

Exit 1 means a changed finding is still there.
