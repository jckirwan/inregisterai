# Migrating from a scan

You have scanned an app and want to try InRegisterAi. Two tools in `packages/migrate` use the scan's `findings.json` to get you started. They are separate from the scanner on purpose ([0026](decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md)). A third, `capture`, reads the running site instead of the scan: see [Start from the rendered site](#start-from-the-rendered-site).

Scan first, with finding keys:

```sh
bun run scan apps/messy-app --json --no-report > findings.json
```

## Start from the rendered site

Rebuilding a site goes best from what it draws, not from its components one at a time. `capture` does the measuring, so an AI tool only does the judgement: which blocks draw each section, and binding the data. It reads a running site in Chromium, so run the site first (a local build is fine) and install the browser once with `bunx playwright install chromium`.

```sh
bun packages/migrate/src/cli.ts capture http://localhost:3000 \
  --routes / /about /work --widths 390,1440 --out capture --library-release dist/release
```

`--routes` and `--widths` take every value up to the next option. The defaults are `/`, 390 and 1440, and the folder `capture`. It never writes into the site. The decision is in [0037](decisions/0037-capture-reads-the-rendered-site.md) (proposed).

| In the folder | What it holds |
|---|---|
| `sections.json` | Each route at each width: its sections from top to bottom (landmarks such as banner, navigation, main and contentinfo, and large bands with no landmark), each with its box, headings, sample words, links, controls and pictures. Items that repeat with the same shape, such as a row of cards, are one pattern with a count |
| `styles.json` | Every computed colour (words, fill and edge), font family, size, line height, letter spacing, weight, case, corner radius, shadow, space (padding, gap and margin), edge width, control height and max width in use, each with how often and an example of where. Grouped into likely scales: colours as greys and hues from dark to light, sizes as ratios to body text, space on the unit most of it fits. Also how links, buttons and cards change on hover and focus |
| `screens/<route>-<width>.png` | A full-page screenshot. The names are the same on every run, so a pixel diff can compare a rebuild with the original |
| `brand/` | A draft definition with one brand, `brands/draft.css`, that passes the check. A font the site loads itself is registered in `assets/` with `"loaded": "site"` |
| `capture.md` | Where each brand setting came from, what the check refused, and every value with no setting |

**How the brand draft is made.** It starts from the sample brand whose page colour is nearest the site's, so a dark site starts dark. Then each setting is one of three things:

- **Measured.** The page colour, body text and its quieter greys, the action colour (links and button fills) and its hover, edges, cards, fields, buttons, corners, fonts, the type sizes, weights, line heights, letter spacing, the space scale and the tap size.
- **Following another.** A setting the base brand draws in its action colour, such as a tick box's edge, follows the site's action colour.
- **Not seen on the site.** Badges, the data palette, dialogs and the rest keep the base brand's value. Set each one by eye.

The check is run on the draft as it is written. A measured value it refuses, such as a field edge too pale to see on the field, goes back to the base value, and `capture.md` gives the check's reason. A value no setting holds, such as a one-off colour or a max width, is never typed into the brand: it is listed in `capture.md`, most used first, to name as a setting, map to one, or drop.

**Then rebuild.** Give an AI tool the screenshots, `sections.json` and `capture.md`. For each section it finds the blocks that draw it, then binds the words and data. Capture again after the rebuild and diff the screenshots of the same name.

## Draft a definition

```sh
bun packages/migrate/src/cli.ts draft findings.json --out draft --project apps/messy-app \
  --library apps/messy-app/src/components --library-release dist/release
```

It writes a new folder. It never writes into the app, and refuses a folder inside it.

The draft is built on the product's release, so `find` and `get` on it see the release's blocks. Name the release with `--library-release`: the release folder (`bun run release` writes one to `dist/release`), or its `library/` folder. With none named, the tool looks in the project for an installed `@inregister/release` or a `library/library.json` a few folders down. If it finds exactly one, it names that one. If it finds several, it names none and lists them.

| In the draft | Comes from |
|---|---|
| `brands/draft.css` | The app's own token CSS (`--tokens`, or the `tokens.css` paths of `drift-scan.config.json`). Colours typed in with no name are listed, commented out, for you to name |
| `inregister.json` | The manifest, naming the release's library as `library` |
| `words/en.json` | Words typed into screens, with keys like `invite-modal.send-invite`. Words the scan cut short are read back in full from the source. Words that cannot be read back exactly, such as words with a value in the middle, are left out |
| `blocks/` | Empty. The shared library's exports (`--library`, or the config's package entries) are matched with `find` against the release's shared list, or `--against` a definition. A match uses the shared block. Everything else goes on the to-do list, because a card that points at a React component can never pass the check |
| `contract/calls.json` | RTK Query endpoints in the source, and calls the scan found written by hand |
| `TODO.md`, `todo.json` | The check's refusals on the draft, and each library component with no shared block yet (code `component`, with the block it looks like), most findings first. Each item points at real findings |

The draft will not pass the check yet. The to-do list is the way there.

## Fix what has one right answer

```sh
bun packages/migrate/src/cli.ts fix findings.json --project apps/messy-app \
  --tokens apps/messy-app/src/styles \
  --words definition/words/en.json --word-call word --word-from ./inregister/web/words \
  --button Button --button-from @acme/ui \
  --text-field TextField --text-field-from @acme/ui \
  --keys-out keys.json
```

It prints a diff and changes nothing. Add `--write` to change files. A change is made only when it is certain:

- A colour becomes `var(--setting)` only when exactly one setting has that colour, in a CSS value or as the whole quoted value of a property.
- Typed-in words become `{word('key')}` only when a key has exactly those words and the key is plain (letters, digits, `.`, `_`, `-`). With several such keys, one is picked: the key of the same screen first, then the first in the words file. Words the scan cut short are read back from the source. Text wrapped over several whole lines becomes one call, and several words on one line are all changed. Needs `--word-call`, and the call imported in the file or `--word-from` to add the import.
- A `:root` token block becomes `@import url('<path>');` of the generated brand stylesheet, with `--brand-css generated/web/brands.css`, only when it sets nothing but settings and the stylesheet sets every one to the same value, and nothing but comments and imports comes above it. The token files are read directly, from `--tokens` or else the `tokens.css` list in `drift-scan.config.json`, so no finding is needed: the scanner does not report a colour that defines a setting in a token file. Without `--brand-css`, each token block is listed as left alone, with a note that offers it.
- A raw `<button>` or `<input>` becomes the shared tag only when every attribute maps cleanly. A `className`, `style` or spread means it is left alone. Needs the tag.

Everything else is listed as left alone, with the reason, and stays in the report.

### A `word()` for the app

`generate` writes `web/words.ts` for an app that draws its own screens. It has `word(key, values)`, `setLanguage(language)`, and the types `WordKey` and `Language`, so a key that does not exist is a type error. `word('team.count', { count: 3 })` fills `{count}` and picks the number form. Point `--word-from` at it, as the app imports it, and `fix` adds the import where a file needs it. Blocks never use it: they read words from the page.

## Confirm with a re-scan

```sh
bun run scan apps/messy-app --json --no-report > after.json
bun packages/migrate/src/cli.ts verify findings.json after.json --keys keys.json
```

Exit 1 means a changed finding is still there.

## The AI-driven loop, for everything else

For findings with more than one right answer, use the loop that pays the drift down with an AI tool and the registry, one finding at a time. The reasoning is in decision 0027.

The AI tool asks before it builds. For each finding it looks in the shared list first, uses what is there, and registers only what is missing, through the one door.

### What you need

- The registry connected to your AI tool ([AI tools](ai-tools.md)), with a write key or sign-in so `register` works.
- The scanner, with the definition: `--definition definition`.
- A baseline ([scanning](scanning.md#use-it-as-a-ratchet-in-ci)), so progress shows.

### The loop

1. Scan and write the findings: `bun run scan <folder> --definition definition`. This writes `drift-scan/findings.md` and `findings.json`. Write a baseline once: `--write-baseline drift-baseline.json`.
2. Pick one page, and take its findings in order. Work page by page, not all at once.
3. For one finding, ask the registry for the steps. In an MCP client, use the prompt `migrate-finding` with the finding's `kind`, `file`, `line`, `what` and `instead`. The steps are:
   1. Read the code and decide what job it does.
   2. `find` the job. The block may already exist.
   3. `get` the best match, to see its settings, words and slots.
   4. Replace the hand-built code. If the shared list lacks a word key or a call, `register` it first.
   5. Change the app's code. `register` changes the registry, never the app.
   6. Scan again. The finding must be gone, and none may have appeared in that file.
   7. Run the check. It must pass.
   8. If either fails, or the right replacement is not clear, undo the edit and leave the finding for a person.
4. When a page is clear, write the baseline again: `--write-baseline drift-baseline.json`. The baseline shrinks, and `--baseline drift-baseline.json --ratchet` in CI keeps the gain.
5. Take the next page.

### When a finding is done

Both must be true:

- The re-scan does not report it, and reports no new finding in that file.
- The check passes.

Anything else is not done. The agent leaves the finding for a person and says why.

### What suits the loop, and what does not

| Kind | Usually |
|---|---|
| `typed-in-words` | Fits. Use a word key, or register the words in every language |
| `hand-written-call` | Fits when the call is in the contract, or can be registered |
| `hand-rolled-control` | Fits when `find` returns a block for the job |
| `likely-copy` | Fits when one shared block can replace both copies |
| `typed-in-colour` | Fits when a brand setting matches. A new setting is a design choice for a person |
| `accessibility-gap` | Fits when a shared block carries the label and focus rules |

### Check the loop works

`packages/service/test/migration-loop.test.ts` runs a scripted MCP client through the loop on a copy of `apps/messy-app`: the prompt, `find`, `register`, the edit, the re-scan and the check. It proves the steps without a model. A refused change writes nothing.
