# Migrating from a scan

You have scanned an app and want to try InRegisterAi. The tool in `packages/migrate` uses the scan's `findings.json` and your source to get you started: with one command, or one step at a time. It is separate from the scanner on purpose ([0026](decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md), [0097](decisions/0097-migration-may-change-a-site-after-one-yes.md)). Its `capture` command reads the running site instead of the scan: see [Start from the rendered site](#start-from-the-rendered-site).

## Two steps

In your site's own folder, with Node 22 or later. You need no copy of this repository.

```sh
npx @inregisterai/scan src
npx @inregisterai/migrate
```

The second command finds `drift-scan/findings.json`. It says what to run if it is missing or older than your source. Then it works on a copy of your files, so you see everything before anything changes:

1. **Draft.** A definition made from your scan and your token files, written beside your site as `<site>-inregister`. It is never written over.
2. **Fix.** Findings with one right answer, such as a typed colour that one of your settings holds. A colour in a file that calls `createTheme` is left alone, since MUI computes with it.
3. **Connect.** Your own design settings read from the brand, and so does your MUI theme. Each keeps today's value as its fallback, so the site looks the same.

The run makes only the changes it is sure of. It moves no component: that is [your AI tool's part](#then-your-ai-tool). `--swap` also moves the few shadcn/ui and MUI components whose every prop maps to an atom.

It prints a plan of under 40 lines and writes the whole diff to `drift-scan/plan.diff`. In a terminal it asks once. With no terminal it changes nothing unless you add `--yes`. It will not write over uncommitted work, or in a folder that is not in git, unless you add `--allow-dirty`. After writing, it scans again, checks that the fixed findings are gone, and writes `drift-scan/left-to-do.md`: what is left, as a work list for your AI tool.

**What it adds to your site.** The same yes does it:

1. It adds `@inregister/release` (on npm, `@inregisterai/release`, at one exact version) with your own package manager, found by your lockfile. It does not run a shell. In a workspace the lockfile above your site changes, and the plan names it. Yarn is asked its version after your yes, since Yarn 1 and later ones take other flags. If it does not answer with a version that can be told to run no install scripts, nothing is installed, and the run prints the command for you.
2. It writes `src/inregister/`: a `mount` file, and `brands.css` with the brand's settings, written by the release from the draft brand. For a MUI site it also writes the theme provider. With `--swap`, the mount loads the atoms too, and defines the ones your screens now use.
3. It adds the import to your app's entry when the entry is certain: a Vite app with one module script in `index.html`, Create React App's `src/index`, or Next.js's root layout. Otherwise it shows the line, and nothing follows the brand until you add it.

The brand's settings sit in the `inregister` cascade layer, so a custom property your own CSS declares under the same name stays yours.

If the install fails, or you pass `--no-install`, the run names `package.json` and the lockfile if they were changed, the other fixes are still made, and `left-to-do.md` lists the steps. A site that already imports the release itself is left as it is. `--release-package <tarball>` installs a release you packed yourself, such as a build that is not on npm.

Two limits of `--swap`. A site that draws on a server, such as one on Next.js, keeps its components: an atom draws its own elements when it wakes, and React throws away a part of the page that changed before it took over. And a site with a dark look keeps them too: a brand is one look, so a swapped component would lose the dark one.

A component also stays when the element around it makes room for it with a margin: a MUI `Stack` with `spacing`, `CardActions` or `DialogActions`, or a `space-y-4` or `divide-x` class. An atom takes no margin from around it, so the room would be lost. A component that does move can still differ in size or edge, such as a button that now takes its own line, so look at each screen after `--swap`.

**What the run trusts.** Nothing of your site's is run before you say yes. It writes only inside your site, never through a link, and finds `git` and your package manager outside your site's folders. After the yes, your package manager runs with your site's own settings for it, and runs no install scripts. The second scan uses the scanner installed in your site, or fetches the one version this release of migrate names into a folder of its own, where your site's npm settings are not read. If it cannot be fetched, your changes stay, and the run says how to make the scan.

The rest of this page is each step on its own. It runs from a copy of this repository, or as `npx @inregisterai/migrate <command>`.

Scan first, with finding keys:

```sh
bun run scan apps/messy-app --json --no-report > findings.json
```

### What moves with nobody touching it

A trial on eight public sites, four built on shadcn/ui and four on MUI, as plans with `--swap` and nothing written:

| What | How much |
|---|---|
| shadcn/ui sites with their own colours to connect | 3 of 4, with 20, 26 and 33 settings. All three have a dark look, so none of their components is swapped |
| MUI sites whose theme is connected | 4 of 4 |
| Library components swapped on the other five sites | 1 of about 1,700 uses |
| Findings with one right answer | 0 of about 2,300 |

So the first run moves the brand and little else. The screens are your AI tool's part.

## Then your AI tool

Step two is two things, in this order ([0099](decisions/0099-migration-connects-the-brand-first.md)).

1. **The brand first.** Your own design settings come from the registry, and your old screens follow them. No screen is rewritten.
2. **Then the components.** Your AI tool moves your screens into the definition, one file at a time, where they are drawn from the registry's blocks and compositions.

Until the second part is done, the site has a live brand and not yet a design system.

To connect the brand, serve the draft from a registry and run `npx @inregisterai/migrate --registry <address>`. See [following only the brand](using-in-a-site.md#following-only-the-brand).

What does not follow the brand:

- colours typed into a screen;
- a CSS framework's own scales for type and space;
- a dark look, which keeps its own values;
- in a Tailwind 3 site that keeps colours as HSL parts, those colours follow their own `--site-*-hsl` setting. A change to `--color-action` does not move them: change that setting too.

```mermaid
flowchart LR
  run[migrate] --> brand[Brand from the registry]
  run --> list[left-to-do.md]
  list --> tool[Your AI tool]
  tool -->|find, get, register| registry[Registry of the draft]
  registry --> screens[Screens held in the definition]
```

`drift-scan/left-to-do.md` is what you give the tool. From the top:

- where the site is now, and the order of work;
- the commands that connect your tool to the registry of the draft, for Claude Code and for a `.mcp.json`. They are printed, never written into your site;
- a short prompt to paste into any AI tool;
- how to write a screen, such as `"frame": "plain"` for a page inside the site's own layout, and what each kind of finding wants;
- one section for each file: its library parts, one line for each import, with the recipe or atom for each; its findings, one line for each kind; and what done means. Shared pieces, the files that two or more others import, come first, with that count.

With the MCP prompt `migrate-screen` the tool gets the steps for one file. `migrate-finding` still does one finding.

A file is done when the scan reports nothing in it, the check has no errors, and it looks the same or better. One thing `register` cannot write is `contract/backend.json`, which says what your backend has. The draft writes it from the calls it read in your site: each method and path, with `"returns": {}`, which is compared with nothing and warned about (IR675). It holds no address of a server and no key. Fill in what each call returns and takes, and add a path by hand for a new call (IR601). A call whose address cannot be read is left out, and is on the to-do list.

The draft writes no stub composition for a window, key handling or values held by hand. Each such file is on the draft's to-do list, with the recipe or behaviour to build it from.

## Start from the rendered site

Rebuilding a site goes best from what it draws, not from its components one at a time. `capture` does the measuring, so an AI tool only does the judgement: which blocks draw each section, and binding the data. It reads a running site in Chromium, so run the site first (a local build is fine) and install the browser once with `bunx playwright install chromium`.

```sh
bun packages/migrate/src/cli.ts capture http://localhost:3000 \
  --routes / /about /work --widths 390,1440 --out capture --library-release dist/release
```

`--routes` and `--widths` take every value up to the next option. The defaults are `/`, 390 and 1440, and the folder `capture`. It never writes into the site. The decision is in [0037](decisions/0037-capture-reads-the-rendered-site.md).

| In the folder | What it holds |
|---|---|
| `sections.json` | Each route at each width: its sections from top to bottom (landmarks such as banner, navigation, main and contentinfo, and large bands with no landmark), each with its box, headings, sample words, links, controls and pictures. Items that repeat with the same shape, such as a row of cards, are one pattern with a count |
| `styles.json` | Every computed colour (words, fill and edge), font family, size, line height, letter spacing, weight, case, corner radius, shadow, space (padding, gap and margin), edge width, control height and max width in use, each with how often and an example of where. Grouped into likely scales: colours as greys and hues from dark to light, sizes as ratios to body text, space on the unit most of it fits. Also how links, buttons and cards change on hover and focus, every button with what its markup, styles and screenshot say about it, and every button and field with its height |
| `screens/<route>-<width>.png` | A full-page screenshot. The names are the same on every run, so a pixel diff can compare a rebuild with the original |
| `brand/` | A draft definition with one brand, `brands/draft.css`, and its own `brands/scales.json` with the steps it added. It passes the check. A font the site loads itself is registered in `assets/` with `"loaded": "site"` |
| `capture.md` | A short summary, under 40 lines: what it fitted, what it could not, and how sure it is of each. Read it first |
| `section-map.md` | Each route at its widest width, a line per section: what it holds and the blocks that may draw it. Suggestions only |
| `details.md` | Everything the summary counts: the steps added to the scales, the gaps (values that fit no scale), the button kinds, the tap size and its exceptions, the sections, where each brand setting came from, and what the check refused |

**How the brand draft is made.** It starts from the sample brand whose page colour is nearest the site's, so a dark site starts dark. Then each setting is one of three things:

- **Measured.** The page colour, body text and its quieter greys, the action colour (links and button fills) and its hover, edges, cards, fields, each kind of button, corners, fonts, the type sizes, weights, line heights, letter spacing and the tap size. The space steps are not measured: they keep the block defaults, because blocks take their own room from them. The site's other lengths become steps of their own (below).
- **Following another.** A setting the base brand draws in its action colour, such as a tick box's edge, follows the site's action colour.
- **Not seen on the site.** Badges, the data palette, dialogs and the rest keep the base brand's value. Set each one by eye.

The check is run on the draft as it is written. A measured value it refuses, such as a field edge too pale to see on the field, goes back to the base value, and `capture.md` gives the check's reason.

A measured value can also land under a step before it on a scale whose steps must grow. A 24px tap size makes the regular control 24px, under the base's 32px compact control, for example. Then the step the site did not set moves to follow the one it did, so the compact control is 24px too. When the site set both, the later one gives way. `capture.md` lists each move under Moved to keep a scale in order, with what it was and why. The draft always passes the check.

**A brand is never per part.** The site's look is one brand. A rebuild never makes a brand for one part of the site (a chip, a pill, the tabs, a dialog) and never wraps a part in `brand-section` to restyle it: a look that differs on one part is a step on that block's settings, or a gap. The check warns when `brand-section` names a near copy of another brand (IR240, [0059](decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md)). It is a warning, so the check still says passed. A rebuild is not done while one is left: read the warnings for IR240 and IR241, and fix each. The looks most often copied for one spot have a setting of their own: a split of twelve columns (`columns`), a quiet link in a dark side bar (`link` `tone`, `--inverse-muted`), words on a tinted box (`stack` `washwords`), a lifted label (`labelplace: raised`), small page buttons (`--pages-*`), one table's room (`table` `padding`, `headfit`) and one larger button (`density: roomy`).

**Values become steps, not a list.** A rebuild should never have a reason to type a value, or to make a brand for one part of the site to hold one. So each value the site uses that no setting holds, and that belongs to a scale ([brands](brands.md#scales)), becomes a step on that scale, written into the draft for real: the draft's own `brands/scales.json` adds the step and the brand sets its value. The check then passes the draft with it, and a rebuild writes `gap: 9`.

| Kind of value | Scale |
|---|---|
| Padding, gap and margin | `space` |
| Font size | `size` |
| Line height | `leading` |
| Letter spacing | `tracking` |
| Font weight | `weight` |
| Corner radius | `radius` |
| A shadow on pictures | `glow` |

- **Near values are one step.** Lengths within 2% of the larger, or half a pixel, are one step, so 71px and 72px are one. Line heights within 0.02 and letter spacing within 0.005em are one too. The step takes the most used of them, and `capture.md` lists what was folded in.
- **Names and places follow the size.** A new step is placed straight after the step just under it, with `after` ([0042](decisions/0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md)), and named for it: `body-plus`, then `body-plus-2` for the next size up. Over a step of nothing, such as radius `none` or space `0`, it is named for the step above: `card-minus`, then `card-minus-2`. So a 6px, 12px and 8px radius under a 16px card are `card-minus`, `card-minus-3` and `card-minus-2`, in that order of size, and no radius above zero is named after `none`. On a scale of numbers, a value above the top step takes the next number.
- **The space steps keep their meaning.** Blocks take their own room from the space steps (step 4 is a block's default padding), so capture never sets them. A length they hold within the tolerance is that step; any other length is a step of its own between them, such as `3-plus`.
- **A step the site gave no value may take one.** On a scale whose steps must grow, a value between two steps fills a step the site did not set, such as `lede`, when one sits between them. A value under the smallest step, with no step to place it after, is a gap with the nearest step.
- **No step without a use.** Every step drafted is a value the site uses. A shadow with no blur is a hard edge, not a glow, so it is a gap; so is a radius on some corners only.
- **What is left is a short list of gaps.** A one-off colour, a font family, a case, an edge width or a max width fits no scale. Each is listed with the nearest setting and why it fits none. A page column's width is the container's `max`, which is fixed, so a max width is a gap too.
- A step the check refuses comes out of the scale again, and its value joins the gaps with the check's reason.

**Button kinds.** Every button and button-like link is sorted into primary, secondary, quiet or danger, from three sources. A link is button-like when it is drawn as one: a fill or an edge, padding to its sides, and a box or rounded corners, such as a pill. The drawing may be on the link or on its one child, as when a router's link wraps a styled pill. A card drawn as a link is not one: it holds headings or paragraphs, or is taller than a button. Each piece of evidence gives points to one kind, and `capture.md` shows them all.

- **Markup:** a submit button in a form; class names and data attributes such as `btn-primary`, `outline`, `ghost`, `link` or `danger` (a utility class such as `text-sm` does not count); the attributes of a custom element that wraps only the button, such as `variant="primary"`; words such as Delete or Remove (danger) and Cancel or Back (secondary or quiet).
- **Styles:** filled with the action colour or another colour (primary), filled with a grey or drawn with an edge and no fill (secondary), no fill and no edge (quiet), a red fill or red words (danger), and heavy words on a fill. A faint edge counts as an edge. A button drawn as words alone (no fill, no edge, no padding above or below, and no taller than its line) counts toward quiet.
- **Screenshot:** the most common colour inside the button against the colour round it, and how prominent it is (its area times that contrast) beside the other buttons on its page. The most prominent counts toward primary.

A kind is given when it leads the next by at least 2 points and holds at least 45% of all points. Any other button is listed as not classified, with its points, for a person to choose. The most frequent look of each kind sets that kind's settings (`--button-*`, `--button-secondary-*`, `--button-quiet-*`, `--button-danger-*`, and `--button-bare-*` when quiet buttons are drawn as words alone). The words of every button (case, letter spacing, weight and size) are set from the primary buttons, or else from buttons drawn as controls, never from the most frequent button, which is often a small text button in every card. In a rebuild, each button takes its kind as its `emphasis` step.

**The tap size.** `--tap-min` is the height most buttons and fields share. When no height is clearly the most shared (at least 40% of them, and half as common again as the next), it is the primary button's height. It is never the smallest control's height, and never under the least size the check allows ([0029](decisions/0029-tap-targets-the-aa-floor-and-a-brand-choice.md)). Tick boxes, dots, sliders and text areas are left out. So are buttons drawn as words alone: they are quiet buttons, but as tall as their words, not as a control, so a page with one in every card still takes its tap size from its real controls. A control 4px or more under the tap size is listed as an exception with its route, selector and height. Do not lower the brand's tap size for it: each would take a per-use tap step on that one use, set by the page or composition.

**The section map.** `section-map.md` is a first plan: for each section, the blocks that may draw it, each with its reason. A banner suggests `navbar`; a row of items with headings, `card` in `columns`; fields, `form` and the field blocks; a dialog, `dialog`. A composition is suggested when a word of the section's heading names it, such as `pricing-table` for a section headed Pricing. Every block is kept only when `find` on the release (or the base definition, with no release) knows it. These are suggestions in a markdown file, never a definition.

**Then rebuild.** Give an AI tool `capture.md`, `section-map.md` and the screenshots. For each section it checks the suggested blocks against the screenshot, then binds the words and data. It opens `details.md` and `sections.json` only to look something up. Capture again after the rebuild and diff the screenshots of the same name.

## Draft a definition

```sh
bun packages/migrate/src/cli.ts draft findings.json --out draft --project apps/messy-app \
  --library apps/messy-app/src/components --library-release dist/release
```

It writes a new folder. It never writes into the app, and refuses a folder inside it.

The draft is built on the product's release, so `find` and `get` on it see the release's blocks. Name the release with `--library-release`: the release folder (`bun run release` writes one to `dist/release`), or its `library/` folder. With none named, the tool looks in the project for an installed `@inregister/release` or a `library/library.json` a few folders down. If it finds exactly one, it names that one. If it finds several, it names none and lists them.

| In the draft | Comes from |
|---|---|
| `brands/draft.css`, the starter part | Every setting the release's blocks read that the site does not give, from a starter: InRegisterAi's sample brand whose page colour is nearest the site's, as the release carries it (`library/starter/`). They are under a comment that says so. Fonts are the system's. Where the site gives an action colour, the parts that used the sample's follow it. In a shadcn theme, `--muted`, `--accent` and `--secondary` are fills, so their `--color-` aliases are not taken for the brand settings of those names, which colour words. The check then judges the whole brand: a value it refuses is moved until it passes, a starter value before one of the site's, and the page colour never. Each move is written beside its setting, and the command names each of the site's values that moved. So a draft brand passes with nothing done by hand |
| `brands/draft.css` | The app's own token CSS (`--tokens`, or the `tokens.css` paths of `drift-scan.config.json`). A local `@import` in a token file is followed, once for each file, and the draft lists every file it read. Where the site names its colours as most themes do (`--foreground`, `--background`, `--primary`, `--muted-foreground`, `--border`, `--destructive`, `--card`, `--popover`, `--ring`), the draft sets the matching brand setting from it and lists each one as a comment line, so you can delete it. A setting the site already sets is never overridden. Colours typed in with no name are listed, commented out, for you to name |
| `inregister.json` | The manifest, naming the release's library as `library` |
| `words/en.json` | Words typed into screens, with keys like `invite-modal.send-invite`. Words the scan cut short are read back in full from the source. Words that cannot be read back exactly, such as words with a value in the middle, are left out |
| `blocks/` | Empty. The shared library's exports (`--library`, or the config's package entries and the folders its `shared.importSources` name: a relative path, an alias from the tsconfig, or `@/` and `~/` for `src/`) are matched with `find` against the release's shared list, or `--against` a definition. A match uses the shared block. Everything else goes on the to-do list, because a card that points at a React component can never pass the check |
| `compositions/` | One composition for each file where the scan found an overlay, key handling or local state done by hand, never a new coded block. A hand-built overlay becomes an `overlay` with the handles `window` and `title` and the `dismiss` and `trap-focus` behaviours. State held by hand becomes a value under `local`. Behaviours the scan saw with no overlay to hold them, and values formatted in code (the content layer's formatters are not built yet), go on the to-do list as `behaviour` and `format` items |
| `contract/calls.json` | RTK Query endpoints, calls on axios and ofetch instances and `@wordpress/api-fetch`, and calls the scan found written by hand: each with its method, its path and what fills the blanks in the path. See [How a site reaches its backend](#how-a-site-reaches-its-backend). When the scan kept no address for a call, it is read again from the call's line in the source; a call that cannot be read with certainty goes on the to-do list with the reason |
| `TODO.md`, `todo.json` (`swap` items) | With `--recipes recipes`, the library components the site uses are matched to the recipe that stands in for each, from the `matches` in every `recipe.json`, and listed as `swap` items, most uses first: shadcn/ui (`@/components/ui/*`, any alias), `@mui/material`, and any package a recipe names ([recipes](recipes.md#a-match)). An element in a `.blade.php`, `.html`, `.vue` or `.svelte` file is listed when a recipe names its tag. A use no recipe covers is listed too. Nothing is rewritten, and no number from a library is read: a site's own theme is its own |
| `brands/draft.css` (MUI theme) | The values a site gives `createTheme` or `extendTheme` (`palette` colours, `typography.fontFamily` and `fontSize`, `shape.borderRadius`) are read from its own source into brand settings, in a section that says where each came from. Only literals the site wrote are read: a variable or a call is skipped, a dark theme is left out, and MUI's defaults are never filled in. A setting the token files already give stays. A value under a floor (words under 4.5 to 1 on the page or a raised surface, an edge under 3 to 1, body text under 14px) is raised to the nearest value that passes, and the draft and the command name each one |
| `TODO.md`, `todo.json` | The check's refusals on the draft, and each library component with no shared block yet (code `component`, with the block it looks like), each hand-written call that could not be drafted (code `call`), and each way the site reaches its backend (code `api`), most findings first. Each item points at real findings, and an `api` item at places in the source |

The brand passes the check. The rest of the draft may not yet: the to-do list is the way there.

## How a site reaches its backend

The draft reads the site's imports and calls, and puts one `api` item on the to-do list for each recipe that applies:

| Seen | Recipe |
|---|---|
| RTK Query | `api-rtk-query` |
| Redux thunks (`createAsyncThunk`, `redux-thunk`) | `api-redux` |
| Apollo Client | `api-apollo` |
| urql, graphql-request, a GraphQL document or a `/graphql` address | `api-graphql` |
| TanStack Query, SWR, ofetch and `$fetch` | `api-query-functions` |
| axios | `api-axios` |
| Pinia stores that fetch | `api-vue` |
| Inertia, `laravel-vite-plugin`, the Sanctum cookie call, or a `composer.json` (in the folder or the one above) that requires `laravel/framework` | `api-laravel` |
| The WordPress REST API (`/wp-json/`, `rest_route=`, `@wordpress/api-fetch`, `wpapi`) | `api-wordpress` |
| MSAL, next-auth, OpenID Connect libraries | `sign-in-oidc` |
| passport-saml and other SAML libraries | `sign-in-saml` |

Only what is certain goes into the contract. A call whose method or address is not written out, an address joined to a value with `+`, and an endpoint that runs its own function are listed with the reason. So are query values and body fields, because their types are not known. GraphQL operations are listed as reads and writes, and are not written into the contract yet. When the site names one backend address, the item says to give it to `createClient` as `baseUrl`. When it names more than one, those calls are listed, to be added as APIs in `contract/apis.json`.

No header, token or password is copied from the source. A call whose address carries a name and a password, or a part that looks like a key, is left out of the contract.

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

- A colour becomes `var(--setting)` only when exactly one setting has that colour, in a CSS value or as the whole quoted value of a property. The same colour written another way is the same colour: `#FFF`, `#ffffff` and `rgb(255, 255, 255)` match, and a see-through `rgba()` matches only the same colour. The token files are those of `--tokens`, or else the `tokens.css` list in `drift-scan.config.json`, and their local `@import`s are followed.
- Typed-in words become `{word('key')}` only when a key has exactly those words and the key is plain (letters, digits, `.`, `_`, `-`). With several such keys, one is picked: the key of the same screen first, then the first in the words file. Words the scan cut short are read back from the source. Text wrapped over several whole lines becomes one call, and several words on one line are all changed. Needs `--word-call`, and the call imported in the file or `--word-from` to add the import.
- A `:root` token block becomes `@import url('<path>');` of the generated brand stylesheet, with `--brand-css generated/web/brands.css`, only when it sets nothing but settings and the stylesheet sets every one to the same value, and nothing but comments and imports comes above it. The token files are read directly, from `--tokens` or else the `tokens.css` list in `drift-scan.config.json`, so no finding is needed: the scanner does not report a colour that defines a setting in a token file. Without `--brand-css`, each token block is listed as left alone, with a note that offers it.
- A raw `<button>` or `<input>` becomes the shared tag only when every attribute maps cleanly. A `className`, `style` or spread means it is left alone. Needs the tag: `--button` and `--text-field`, or else the tags the config names in `shared.roles` (`button`, `text-field`), imported from the config's one package export when it names exactly one.

Everything else is listed as left alone, with the reason, and stays in the report. A kind of finding no codemod was switched on for is counted, with the flag that switches it on, so "nothing is certain" never hides a missing flag.

### Swap a library component for its atom

```sh
bun packages/migrate/src/cli.ts swap <project>          # a dry run
bun packages/migrate/src/cli.ts swap <project> --write
```

A use of a library component becomes the recipe's atom when every prop on it maps. The mapping is data: the `swap` rule of a match in `recipes/*/recipe.json` (see [recipes](recipes.md#the-swap-rule)), so a new recipe adds one with no change in code. Recipes for another library, such as your own, are given with `--recipes <folder>`, and `migrate recipes <folder>` says which of them the tool would ignore, and why.

In this repository these have a rule:

- shadcn/ui: `Accordion`, `Avatar`, `Badge`, `Button`, `Card`, `Checkbox`, `Input`, `Label`, `Progress`, `Separator`, `Switch`, `Textarea`, `Toggle`.
- MUI: `Accordion`, `Avatar`, `Button`, `Card`, `Checkbox`, `Divider`, `LinearProgress`, `Stack`, `Switch`, `TextField`, `Typography`.

A component made of parts moves whole or not at all. Some are named only so they stay with a reason, such as dialogs, menus, tabs, alerts, `Box` and `Grid`.

MUI's `Stack` becomes `ir-stack`, or `ir-row` when `direction="row"`: `alignItems` becomes `align`, `justifyContent` becomes `spread` (a row only), and `spacing={n}` becomes `gap`. The gap is read from the site's own theme: the `spacing` it gives `createTheme`, times n, then the brand space step of that size (`--space-N` in the files given with `--brand`). A site that sets no spacing, or a size no step measures (a Stack with no `spacing` is a gap of 0px, which the atom must be given as a step), is left alone, and MUI's default of 8px is never assumed.

A use with a class (`className`, `cn()`), `sx`, `style`, a spread, or a value the recipe does not name is left alone, and the command says why. So is one whose swap would change what it does:

- Its parent hands it props of its own: `asChild`, a `Slot`, shadcn's `FormControl`, a trigger or close wrapper, a prop that takes an element, or a MUI `Tooltip`, button group or transition.
- A MUI radio group, button group, toggle group or form control stands around it at any depth, and it is a component that listens to that.
- In a library other than shadcn/ui and MUI, a component stands around it at any depth, the library's or the site's own, unless that one is swapped too or the recipe's rule for it keeps its children (`keep`). Such a library is also held to the stricter of the two rules below for what is inside: a class, or a bare element with a look of its own, keeps the component.
- In a library other than shadcn/ui and MUI, it comes from a path the recipe does not name, such as `@acme/ui/icons`. It is on the to-do list with the recipe's name.
- Its name there is something of the file's own, such as a parameter or a variable of that name.
- In a library other than shadcn/ui and MUI, it is handed on out of sight: it is an argument of a call such as `cloneElement`, the value of a variable, or drawn by a function that is no component, such as a `cell` of a table's columns. A list drawn with `map` and a `render` call are fine.
- Its file has a syntax error, is longer than a million characters, or is nested too deep to read. Then nothing in the file is swapped.

One thing is not seen. A component of the site's own may draw a library's control, and stand inside a group or a form item in another place or file. The swap reads one file at a time, so it does not know of the group. Look at such components by hand, or name the group in the recipe's rule with `group`: then a control with no group around it in its own file stays, and the command says so.

More that stays:

- A shadcn `Separator` that does not say `decorative={false}`: it is decoration, and `ir-divider` is announced.
- A MUI `Divider` whose file does not show it stands in no list, since in a list or menu it is a list item.
- MUI `Typography` takes the colour around it and `ir-text` does not. It moves when its `color` maps, or when everything around it in the file is a plain element with no class or colour.
- A `CardTitle` the site's own `components/ui/card` draws as a heading, or one whose file cannot be read.
- A `Card`, `Stack` or `Accordion` that holds content with a look of its own. The atoms' reset reaches what is inside an atom ([0076](decisions/0076-the-stylesheet-asks-for-one-mark-above-an-element.md)), so it would take the content's margin, padding and border. It moves when it holds only words, atoms, plain elements, and, in a shadcn site, Tailwind classes the reset does not touch, such as `flex` and `gap-2`. A component of the site's own inside, or `{children}`, keeps it.
- Anything on a site that draws on a server: one with Next.js, Gatsby, Astro, Remix, React Router's framework, TanStack Start or Vike, or one that calls `hydrateRoot` or draws to a string or a stream itself.
- A click handler moves to the atom's `onpress` only as an arrow that takes nothing, such as `onClick={() => close()}`, and only on a site with React 19. Any handler that may read the event stays.

A shadcn `Button` with no `type` sends the form it is in, so its `ir-button` says `submits`. Those stay as findings for the scan. A word typed into a child is written as a JSON string, never raw, and a library import nothing else uses is taken out. A template is never rewritten.

With `--recipes`, `draft` also lists each `useState` that holds an open or selected value beside a library component as a `state` item, with a drafted key (the file's name and the value's name). The key is for a person to confirm and register as UI-only state; nothing is written to the site.

### Open a dialog or a drawer by its handle

The dialog and the drawer are compositions on the overlay stack ([0056](decisions/0056-a-composed-window-is-opened-by-its-handle.md)). A use is opened by its handle, not by an `open` setting, and closes itself, so it raises no `close`. A definition written before this moves with one command:

```sh
bun packages/migrate/src/cli.ts open-by-handle definition
```

It reads only the definition. It takes `open` and `on close` off each dialog and drawer use and gives the use a handle, the one it has or one made from its open value's name. A button whose action only set that value now asks the stack: `{ "open": "<handle>" }` or `{ "close": "<handle>" }`. An action that set more keeps its other values and the step is added after it. State values and actions nothing uses any more are taken away. It prints what it would change; add `--write` to change the files.

### Move a definition to a newer release

A definition built on an older release can be refused by today's check. `upgrade` fixes what has one right answer and lists the rest:

```sh
bun packages/migrate/src/cli.ts upgrade definition
```

It is a dry run. Add `--write` to change the files, then run `bun run format` on the folder to write them in the shorthand. It handles:

- IR144, a list that repeats with no key: a `key` is added where each item has an obvious id (`id`, then `key`, `uuid` or `slug`), or where the items are plain words or numbers. The item's shape is read from the card's props, the page's content shape, or what the call returns. A list whose items have no id, or whose shape is not known, is listed with where it is.
- IR714, an atom that does not name its control: the control is named when the atom's web code makes exactly one element with `createElement`. An atom whose code makes several, or none, is listed. A card above atom level that names a control has it taken off.
- Release 0.8 renames ([CHANGELOG](../CHANGELOG.md#upgrading-from-07)): a use of the old `close-button` atom becomes a `button` with `iconframe: square` and `icon: close`, a use of `icon-button` a `button` with `iconframe: padded`, and a use of `hidden-text` a `text` with `unseen: true`, each keeping its settings. A definition with its own card of that name is left alone. The level names `molecule`, `organism` and `template` become `block` (IR177). It lists a close button that says nothing about a press, since it no longer closes the dialog round it, a tag with a remove label or action (use the `removable-tag` recipe), and atoms still in the old `blocks/` folder. An image with `fullsize` becomes the `linked-image` recipe when the site registers it (in `registerFrom` or as its own card) and every setting on the use is one the recipe takes; any other image with `fullsize`, `opens` or `newwindowlabel` is listed, with the fix.
- Variant names within a set ([0070](decisions/0070-a-variant-is-asked-for-within-its-sets-name.md)): a use of a shipped look becomes `shadcn.<name>` or `mui.<name>` when its recipe is in `registerFrom`, and a use of a look of your own set that says `as` becomes `<as>.<name>`. A name your own set gives with no `as` is left alone. A variant bound to content, and a name several sets give, are listed. It reads the definition folder only, so run it on each folder that holds pages.
- Versions for live calls ([0148](decisions/0148-one-question-has-one-request-on-its-way.md)): it lists each call with `changes` and no number for its `version` (IR687, IR689), and each action that marks such a call old and gives no `version` (IR688). It cannot add one, because only the backend can send it. [What the backend must send](using-in-a-site.md#the-backend-contract-client).

Each new rule that refuses old definitions says in its record whether `upgrade` handles it.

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
| `hand-rolled-overlay` | Fits when a composition on the overlay stack, such as `confirm-overlay`, does the job. Otherwise the draft's composition is the start |
| `hand-rolled-behaviour` | Fits when the behaviour named in the finding goes on an atom of the composition |
| `local-ui-state` | Fits. Declare it under `local` in the composition, and bind it as `@local.name` |
| `hand-formatted-value` | Fits. Bind the raw value and show it with the formatter the finding names, such as `"@order.total as money"` ([0067](decisions/0067-formatters-by-name-in-the-content-layer.md)). A sentence built from parts becomes a word with formatted blanks. Dates wait for a date formatter: leave those and keep the list |
| `overrides` | Fits when a setting of the block's use, such as `tap`, says it. Otherwise the brand file. A new setting on a block is a design choice for a person |

### Check the loop works

`packages/service/test/migration-loop.test.ts` runs a scripted MCP client through the loop on a copy of `apps/messy-app`: the prompt, `find`, `register`, the edit, the re-scan and the check. It proves the steps without a model. A refused change writes nothing.
