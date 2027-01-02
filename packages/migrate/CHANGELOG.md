# Changelog

## 0.3.1 - Unreleased

For release 0.26.0 of InRegisterAi.

### Added

- Recipes for any component library. A library is the package a recipe's match names in `importFrom`, so `--recipes <folder>` works for your own. Components made of members, such as `Tabs.List`, are read too ([0285](https://github.com/jckirwan/inregisterai/blob/main/docs/decisions/0285-what-a-library-is-comes-from-the-recipes.md)).
- A recipes folder may hold one folder for each library, and a recipe's card may have any name in `blocks/`.
- A match may name a `tag`, such as `x-button`. Each Blade, HTML, Vue or Svelte file that writes it gets a to-do item. Templates are never rewritten.
- `migrate recipes <folder>` lists what the tool would ignore in a recipes folder, and why.

### Changed

- MUI X components are on the to-do list, each with its recipe.
- A swap rule that writes `style`, a class, raw markup, or an event without `handler` is refused.
- A MUI component stays when a group or form control it listens to stands around it at any depth, not only right around it.
- `swap` reads each file with TypeScript's parser, which is in the package. A component in a comment or a string is no use, and one whose name is the file's own there stays with the reason. A file with a syntax error is not changed.
- In a library other than shadcn/ui and MUI, a use handed to a call, held in a variable or drawn by a function that is no component stays.
- An import goes only when nothing in the file stands for it, and only its own text goes. A state is looked up where its name is used, so a prop of the same name in another component is not taken for it.
- The words of a swapped component keep a no-break space, and a space after a component written over several lines stays. A file keeps its own line ends.
- A swap rule may name the `group` its component reads, and a recipe may name a component with an underscore, such as `UNSTABLE_Toast`.

### Fixed

- A starter brand draws its watermark in the site's quiet words where the usual one is too strong for the site's colours, and the words on its light scrim are black.

### By hand

`upgrade` writes and lists nothing for what 0.26.0 changes. Run `generate` again, without which a behaviour your page names is loaded when first needed. Then run the check:

- **A `match` answer that is not a step of its scale** is now refused. It passed before and drew the default. Give a step of the scale.
- **A link drawn as a button in a filled area** is now read for contrast (IR528). Take another tone or look.
- **A link with no underline beside other words on one line** is refused (IR197). Give it a line, or make it bold.

Look at two things, which the check does not say:

- **A `gap` on an inline list** now sets the room between its items. Before, it did nothing, so a list that names one will move.
- **`fold-when-narrow`** raises `fold` once when first drawn narrow.

## 0.3.0 - 2027-01-01

For release 0.25.0 of InRegisterAi.

### Fixed

- `upgrade` keeps the `wash` of a tag whose `tone` is bound, and lists it for a person. The wash is drawn when the tone holds nothing. It still takes the `wash` off beside a typed `tone`.

### By hand

`upgrade` writes and lists nothing for what 0.25.0 newly refuses. Run the check, then:

- **Settings that fight** by way of a variant, a setting handed to a composition or a `match` bind (IR136): take one of the two off the use, or ask for another variant.
- **A site's own atom, block, behaviour or helper with a name the product now ships**: rename it.
- **A site's own block with a setting called** `window`, `pace`, `ease`, `delay`, `keepmounted`, `focusfirst` or `reveal`: rename the setting.
- **A brand under the new watermark floor**: set a fainter `--watermark-ink`. A brand file that lists every setting by hand also needs the four `--thickness-*` settings.

## 0.2.1 - 2026-12-30

For release 0.23.0 of InRegisterAi.

### Added

- `upgrade` lists each call with `changes` that does not say where its answer's version is, and each action that marks such a call old without one (IR687, IR688, IR689). It writes nothing for these: only the backend can send a version.
- `upgrade` knows every set of looks the product ships, so a look asked for by its old bare name is moved to the set that holds it.

## 0.2.0 - 2026-12-27

It reads the `findings.json` of `@inregisterai/scan` 0.4.0 or later.

### Fixed

- `--swap` leaves a component whose parent makes room for it with a margin, such as a MUI `Stack` with `spacing` or a Tailwind `space-y-4`. An atom takes no margin from around it, so the room was lost (#375).
- A report read through a pipe arrives whole. It could be cut short.
- The work list says how to follow a registry with `followDefinition`, and to give the contract layer its constraints (#386, #391).
- `git apply` takes `plan.diff`, also where a change is near the end of a file or a file ends with no newline (#375).
- A MUI site that keeps its settings in its theme alone, with no CSS custom property to connect and no component swapped, gets its theme connected. The plan used to say the release was not added, and gave no reason (#375).
- The work list gives the line that keeps a site's linter off the generated folder (#375).
- The work list says a page inside the site's own layout needs `"frame": "plain"` (#375).
- The work list names no recipe that `register` cannot take, such as `mui-atoms` or `mui-layout`. It names the atoms (#375).
- A word written with an entity, such as `&apos;`, is drafted as the page shows it (#375).

### Added

- **The brand is connected first** ([0099](../../docs/decisions/0099-migration-connects-the-brand-first.md)): the site's own colours, corners, fonts and shadows, or its MUI theme, read from the brand, with today's value as the fallback. `--registry <address>` follows a registry live. No component is swapped unless `--swap` asks for it.
- **`migrate` with no command**: a plan, one question, the changes, a second scan and a to-do list in `drift-scan/left-to-do.md`. The recipes come in the package.
- `drift-scan/left-to-do.md` is a work list an AI tool can carry out: the commands to connect it to the draft, a prompt to start with, how to write a screen, then one section for each file, shared pieces first. A library import is one line, and so is each kind of finding (#375).
- Swap rules for one-part and many-part shadcn/ui and MUI components, such as cards, accordions and form fields, with their names, state and handlers. A component is swapped only when it is certain, and the rest are listed with the reason.
- The draft names the API or sign-in recipe for each way the site reaches its backend, and drafts the calls it can read with certainty. A part of an address that looks like a key is written as `...`.
- A swap keeps what the site has. A card, stack or accordion moves only when nothing in it loses its spacing or edges. On a site that a server draws, such as Next.js, no component is swapped, so React's first draw is the server's.
- The draft brand is the site's ordinary look. A value set for dark or print is never taken for it.
- `--no-install` adds nothing to the site. `--release-package <tarball>` installs a release you packed. An install runs no install scripts: Yarn is asked its version first, and nothing is installed when it cannot be told.
- The run adds the runtime to a site that has none, after the same yes: the release with the site's own package manager, a `src/inregister/` folder, and the import in the app's entry when it is certain.
- `draft` writes a whole brand: the site's settings, and a starter's for the rest, marked, with the readability floors held.
- A repository cannot choose what the run writes or runs: no write goes through a link or outside the site, programs are found outside the site's folders, and `git status` runs no monitor, hook or filter the repository sets. The scanner for the second scan is fetched outside the site, so the site's npm settings are not read. Control characters in file names are not printed.
- `draft` follows local `@import`s in the token files, once each, and says which files it read.
- `draft` gives brand settings from well-known colour names (`--foreground` for `--color-text`, and so on), and lists each mapping in the draft so it can be undone.
- `draft` writes hand-written calls into the contract even when the scan kept no address (it is read from the call's line), and lists the ones it cannot read on the to-do list with the reason.
- `draft` reads the components in the folders `shared.importSources` name, the same as package exports.
- `fix` reads the token files and the shared controls from `drift-scan.config.json` when none are given, treats `rgb()` and hex as the same colour, and says which flag would bring in each kind of finding it did not look at.
- `upgrade <definition>`: moves a definition to a newer release. It adds a key where each item of a repeated list has an obvious id (IR144) and names the control of an atom whose code makes one element (IR714), and lists the rest. A dry run unless `--write` is given.
- `upgrade` moves a definition to release 0.8: a use of the old `close-button` or `icon-button` atom becomes a `button` with `iconframe`, a use of `hidden-text` a `text` with `unseen`, and the level names `molecule`, `organism` and `template` become `block`. It lists a close button with no `on press`, a tag with a remove button (use the `removable-tag` recipe), and atoms in the old `blocks/` folder.
- `draft --recipes <folder>` lists the shadcn/ui and MUI components a site imports, with the recipe that stands in for each, as `swap` items on the to-do list.
- `draft` reads the values the site gives MUI's `createTheme` (palette, font family, corner radius, font size) from its own source into the brand, never MUI's defaults. A value under a readability floor is raised to the nearest one that passes, and the draft and the command say which.
- `swap <project> --recipes <folder>`: rewrites a use of a shadcn/ui or MUI component as the recipe's atom when every prop maps, from the `swap` rule of a match in `recipe.json`. A variant is written as the settings the recipe's card gives it. A use with classes, `sx`, a handler, a spread, an `asChild` parent or an unmapped value is left alone with the reason. A dry run unless `--write` is given.
- `draft --recipes` lists open or selected values kept in local state beside a library component as `state` items, each with a drafted key for a person to confirm.
- `swap` rewrites MUI's `Stack` as `stack`, or `row` when `direction="row"`: `alignItems` becomes `align`, `justifyContent` becomes `spread` on a row, and `spacing={n}` becomes `gap`. The gap is the spacing the site gives `createTheme`, times n, as the brand space step of that size, read from the `--space-N` settings in the files given with `--brand`. MUI's default spacing is never assumed: a site that sets none, or a size no step measures, is left alone with the reason, as are `Box`, `Grid`, responsive spacing, `sx`, `divider` and reversed directions.
- `upgrade` rewrites an image with `fullsize` as the `linked-image` recipe when the site registers it and every setting on the use is one the recipe takes, and lists every other image with `fullsize`, `opens` or `newwindowlabel`, with the fix.

### Security

- Nothing from a site's source or config is written unchecked. A theme value written into the brand stylesheet is checked for plain characters first, so it cannot close a rule or start a comment. A `swap` rule is read only when every name in it is plain, a step name is digits only, lookups use own properties only, and a word from the source is written as a JSON string. A tag, import path or word call in `fix` that is not a plain name is refused, with the reason.

## 0.1.0 - 2026-12-15

The first release on npm, as `@inregisterai/migrate`. It reads the `findings.json` of `@inregisterai/scan` 0.4.0 or later.

### Added

- `draft`: a definition drafted from a scan, built on a release, writing only what can pass the check: blocks, compositions, behaviours, local values, brand, contract and words.
- `fix`: the codemods for fixes with exactly one right answer, shown as a diff, written only with `--write`.
- `verify`: proves each applied fix cleared its finding.
- `sidebar-groups`, `entries` and `open-by-handle`: rewrite a definition to the shapes of records 0056 and 0057.
- `capture`: reads a running site in a browser and drafts a brand. It needs Playwright and Chromium, installed apart: `npm i playwright && npx playwright install chromium`.
