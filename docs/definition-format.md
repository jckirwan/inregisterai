# The definition format

This page describes the files in `definition/`. It is for anyone working on the prototype's packages. The types are in `packages/definition/src/types.ts`, and the sample definition is the worked example.

The definition is the design system written down once, as plain files. Everything else in this repository reads it.

## Layout

```text
definition/
  inregister.json          brands, languages, regions, defaults, targets, and folders of registrations kept elsewhere
  left-out.json            things kept off the shared list on purpose (optional)
  app-words.json           word keys the app's own code reads, so the check counts them as used (optional)
  locks.json               settings the application owner locked on compositions, each with a reason (optional; only the maintainer changes it through the door; see The owner locks a setting)
  brands/<id>.css          one brand's settings
  brands/shared.css        settings every brand shares, over the base's (optional)
  brands/floors.json       limits of this definition's own, over the base's (optional)
  brands/optional.json     settings of this definition's own that a brand may leave out, each with a purpose and a default (optional)
  brands/scales.json       steps this definition adds to the base's scales (optional)
  brands/kinds.json        the kind of a setting of this definition's own that every brand sets (optional)
  atoms/*.json             cards for the product's own atoms, the only coded kind (0053, 0066), which a release ships. Read from blocks/ for one more release
  compositions/*.json      cards for composites described as data
  pages/*.json             cards for pages, always described as data
  words/<language>.json    shared words, in one file, or split by area:
  words/<language>/<area>.json   the same words, one file per area (the part of a key before its first dot; "common" for a key with no dot)
  content/<key>.<language>.json   page content, standing in for a content system
  contract/calls.json      backend calls, under frontend-chosen names
  state/<owner>.json       one piece of the app: its shared state, its actions and its constraints (see Owners of state)
  state/tiers.json         the owners that are always active (only the maintainer changes it through the door)
  contract/backend.json    the backend's own description (outside the product)
  contract/apis.json       APIs other than the app's own backend, such as a content service (optional)
  contract/maps.json       maps that turn a call's answer into the shape a block draws (optional)
  contract/mock/*.json     canned answers, standing in for a backend. Each is held to what its call returns (IR686)
  helpers.json             named helpers a bind can pass a value through (optional)
```

## Brand files

A brand file holds only settings, one per line, with no selectors:

```css
--palette-blue: #2447F9;
--color-action: var(--palette-blue);
```

- Names starting `--palette-` are a brand's raw values. Each brand may have its own.
- Every other name is something a block asks for. Every brand must set exactly the same list.
- A setting may point at another with `var(--name)`. It may only point at a setting in the same brand or in `shared.css`.
- **Under every definition is the base** ([0132](decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)): the shared settings, the floors, the optional settings and the scales. A definition built on a release reads the release's copy, in `library/brands/`. A definition built on no library reads the product's own, in `packages/definition/base/brands/`. The definition's own files only add to it: a shared value or an optional setting of the same name is the definition's own, and floors and scale steps are added. A scale the definition writes whole, with `reads`, stands in place of the base's, which keeps a folder written before the base moved loading as it did.
- **The product ships one brand, `neutral`**: the reader's own fonts, plain greys, no files. A release carries it at `library/brands/neutral.css`.
- `floors.json` lists pairs that must stay readable: `{ "text": "--button-text", "on": "--button-surface", "min": 4.5, "why": "..." }`.

### Optional settings

`brands/optional.json` lists settings a brand may leave out, each with a purpose, a default and a kind ([0129](decisions/0129-every-optional-brand-setting-says-its-kind.md)). A measured kind also has a `least` and a `most`, or a `scale`. A setting that a scale's step reads says none of these: its scale does ([below](#what-a-scales-steps-take)). A brand that leaves one out is given the default, so every brand still ends up with the same list. A default is what a brand gets when it says nothing, and the three sample brands each set their own value for the motion settings below.

| Setting | Default | What it does |
|---|---|---|
| `--card-border-image` | `none` | A registered image drawn in a card's border, by name, then how it is cut, such as `frame 30 stretch`. The card's border widths say how thick it is |
| `--title-fill` | `none` | A gradient drawn inside the letters of the page's own title (the rank 1 heading) |
| `--title-fill-ink` | `currentColor` | The colour of the title's letters over the fill. Set it to `transparent` so a gradient shows |
| `--display-size` | `calc(var(--heading-size) * 2.2)` | The size of a heading set at display size, for the one big statement of a page. It may follow the screen, such as `clamp(2.75rem, 7.5vw, 6.5rem)` |
| `--heading-stretch` | `normal` | How wide or narrow the heading typeface is drawn, for a typeface that has a width to set, such as `75%` |
| `--text-lede` | `calc(var(--text-body) * 1.35)` | The size of text set as a lede: the opening lines of a page or a section |
| `--motion-quick` | `150ms` | How long a small thing takes to appear or go: a popover, a menu, a list of choices, a tooltip. `0s` turns it off |
| `--motion-steady` | `250ms` | How long a bigger thing takes to open or close: a drawer, a dialog, an accordion, a panel of links. `0s` turns it off |
| `--motion-ease` | `cubic-bezier(0.2, 0, 0, 1)` | The pace of every move, as a CSS timing function. A value that goes past 1 overshoots a little |
| `--motion-rise` | `4px` | How far a popover, menu, list or tooltip travels as it appears, and how far a dialog rises |
| `--motion-wait` | `150ms` | How long a button waits before it shows a spinner while its action runs, so an action that ends at once never flashes one |

Motion only runs for a person who has not asked for less motion (`prefers-reduced-motion`). Popovers, menus, lists, tooltips, dialogs and drawers fade and move as they open and close in browsers that support `@starting-style`. Accordions and disclosures are uncovered from the top, and covered again, in browsers that support `::details-content`; what follows takes its place at once. Elsewhere they simply appear. The blocks take their motion from shared utilities in the web stylesheet (`ir-motion-overlay`, `ir-motion-dialog`, `ir-motion-drawer`, `ir-motion-disclosure`, `ir-motion-panel`, `ir-motion-reveal`), so one place defines it.

Where the title's letters are see-through, each colour of `--title-fill` must reach 3 to 1 on the page (IR505).

### What a scale's steps take

Each scale in `brands/scales.json` says its `kind`, with the same words as an optional setting: `kind`, `least`, `most` and `values`. Every setting its steps read is held to it, whether a brand must set it, may leave it out, or gets it with a new step: each step's own setting, each suffix of an `emphasis` step, and each setting a floor of the scale names, such as `--data-1-text`.

```json
"shadow": { "steps": ["none", "low"], "reads": "--shadow-{step}", "kind": "shadow" },
"measure": { "steps": ["narrow", "none"], "reads": "--measure-{step}", "kind": "length", "least": "0px", "most": "3840px", "values": ["none"] }
```

A value is read with every `var()` followed. A shadow step takes a shadow itself (`0 2px 8px rgb(0 0 0 / 0.2)`, `inset` and more than one layer allowed, or `none`). A value of another kind is refused (IR536). A scale with no kind is refused (IR537), and so is an optional setting that says a kind its scale already says. A step added later, in a file or through the registry, takes what its scale takes. A change through the registry cannot change what a scale says ([0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)).

### The settings every brand sets

A length that names no scale may say a `step` too, such as `"step": "2px"`, in a fixed unit. A length typed for it is a whole number of steps, or the check warns (IR548). `em`, `ch` and shares of the screen are not held. A `step` on another kind, or beside a `scale`, is refused (IR537).

A setting every brand must set, that no scale's step reads, gets its kind from the base's `brands/kinds.json`, with the same words: `"--card-shadow": { "kind": "shadow" }`. A release ships the file. A setting of your own that the product never reads takes any safe text, unless your own `brands/kinds.json` gives it a kind. That file cannot change a kind the product gives (IR100) or repeat one a scale or `optional.json` says (IR537). `--palette-*` values are free, and are held where a setting uses them.

## A definition built on a release

A site does not need the product's source. It adds a release (`bun run release` writes one to `dist/release`) and names its library in `inregister.json`:

```json
{ "library": "../vendor/inregister/library" }
```

- The library's atoms are read as if they sat in `atoms/`. They are locked: their code was checked when the release was made, and the check does not read it again.
- Every brand must set each setting in the library's `brands/required.json` (IR508). The library's shared settings, optional settings, floors, helpers and left-out list are laid under the definition's own.
- With a library, a definition needs no `atoms/` folder and no `brands/shared.css` of its own.
- The release's `cli.mjs` runs `check`, `generate` and `find` under plain Node.

## The shorthand

A card may be written in a shorter form. The loader turns it into the long form before anything else sees it, so the check, `generate` and the runtime only ever meet the long form. `bun run format definition` rewrites every file in the shorthand without changing what it means, and `--long` writes the long form. The two can be mixed in one file.

| Write | It means |
|---|---|
| `"@plan.name"` | `{ "$bind": "plan.name" }` |
| `"#bio.title"` | `{ "$word": "bio.title" }` |
| `{ "@plan.id": "equals", "to": "@props.chosen" }` | A bind passed through the helper `equals`, with its args |
| `{ "#team.count": { "count": "@people.length" } }` | A word with its blanks filled |
| `"\\@handle"` | The plain text `@handle`. The same for `#` and `\\` |
| `{ "heading": { "rank": 2, "text": "#bio.title" } }` | A placed block, with its settings and words side by side. The block's card says which is which |
| `{ "stack": [ ... ] }` | A block with one slot and nothing else takes its children directly |
| `"each": "@content.shows as show"`, `"when": "@show.link"` | Repeat, and show only when |
| `"on press": "session.choosePlan"` | Ask for a named action. With args: `"on change": { "pressKit.pickPhoto": { "photo": "@event.value" } }` |
| `"on press": { "set": { "local.marked": true } }` | In a composition: set a value it holds itself, declared under `local` ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| `"on press": { "raise": "saved" }` | In a composition: raise one of its own `events`. With what it carries: `{ "raise": { "saved": { "marked": "@local.marked" } } }` |
| `"on press": { "open": "edit" }`, `{ "close": "edit" }` | Ask the overlay stack to open or close the overlay with that handle. See [the overlay stack](#the-overlay-stack) |
| `"on press": ["team.save", { "close": "edit" }]` | Several steps for one event, run in order. Each is written as it would be alone. See [several steps for one event](#several-steps-for-one-event) |
| `{ "outlet": "body" }` | In a composition, where the parent's own slot content goes. Written by a page itself, a [place for the site's own content](using-in-a-site.md#a-shell-round-your-pages) |
| `{ "outlet": "panels", "pick": "@tab.key" }` | Inside an `each`: only the blocks the page placed in that slot with `"key": "<the item's key>"` ([0057](decisions/0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md)) |
| `"props": { "items": ["string"] }` | A card's `props` names its settings, so a setting may be called `items`, `enum`, `required` or `properties`. Elsewhere in a shape those are written `items!` or `items?` |
| `"string"`, `"number"`, `"integer"`, `"boolean"`, `"object"`, `"array"`, `"string:route"` | A shape |
| `"scale:space"` | One step of a brand scale. The loader fills in the steps. See [brands](brands.md#scales) |
| `"small \| regular \| large"` | One of these values |
| `["string"]` | A list |
| `{ "title": "string", "coverWidth?": "number" }` | An object. `?` marks a field that may be left out |
| `{ "[key]": "number" }` | A map: any names, each with this shape. Fields named beside it are allowed too. In the long form it is `{ "type": "object", "values": { "type": "number" } }`. A bare `"object"` still means an object with no fields |
| `"rich-text"`, `"picture"` | A named shape: a tree the product fixes, read exactly as if it were spelled out. See [named shapes](#named-shapes) |

A field may be called `type`, `items` or `required`: `{ "type": "string", "name": "string" }` is two fields, because `name` is no key of the long form. When every key is one the long form has, such as `type` alone or `type` beside `description`, it is read as the long form. Write `"type!"` to say it is a field.

`generate` also writes `registry/card.schema.json`, a JSON Schema for a card in the shorthand, so an editor can check and complete a card as you type.

### Named shapes

Some shapes are long trees that many definitions need, such as what the `rich-text` block draws. The product gives each a name. Write the name wherever a shape goes: a map's `shape`, a call's `returns` or `takes`, a slice's `shape`, a card's settings or content, or one field inside any of them.

| Name | The same as |
|---|---|
| `"rich-text"` | `[{ "parts?": [{ "text?": "string", "bold?": "boolean", "emphasis?": "boolean", "link?": "string", "opens?": "here \| new", "break?": "boolean", "leftOut?": "string" }], "heading?": "2 \| 3 \| 4 \| 5 \| 6", "item?": "bullets \| numbered", "depth?": "1 \| 2 \| 3", "image?": "string", "picture?": "picture", "leftOut?": "string" }]`, what the `rich-text` block's `value` takes. See [rich text](#rich-text) |
| `"picture"` | `{ "src": "string", "alt": "string", "width?": "number", "height?": "number" }`, a picture from content, as the `image` block's `picture` takes it ([0031](decisions/0031-content-may-supply-a-picture-address-from-listed-hosts.md)) |

```json
{ "article.body": { "purpose": "Turns an article into what rich-text draws.", "from": "cms.article", "shape": "rich-text" } }
```

```json
{ "cms.article": { "purpose": "One article.", "backend": { "method": "GET", "path": "/article", "api": "cms" }, "returns": { "title": "string", "body": "rich-text", "cover?": "picture" } } }
```

- The list is fixed by the product, in `packages/definition/src/shapes.ts`. A definition cannot add a name or change what one means, so a name means the same in every definition, release and registry.
- The loader turns a name into its tree before anything else reads it. The check, `generate` and the runtime meet exactly the tree spelled out, so a named shape passes and fails the same checks, with the same words (IR606 and the rest).
- `bun run format definition` writes a tree that is exactly a named shape as its name. A tree that differs in any way, even by a `description`, stays as it is.
- A name the product does not have is refused when the definition is read (IR100), and the message lists the names there are.
- Inside the long form (an object with `type`, `enum`, `properties`, `items` or `required`), nothing is short, a name included. Write `{ "type": "array", "items": ... }` with the tree, or use the name on its own.

### Where `each`, `when`, `on` and `$bind` go

In the shorthand, a placed block is an object with **one key**, the block's name. Everything about that block goes **inside** it, side by side with its settings and words: `each`, `when`, `on <event>`, `container`, `enter` and `leave` too.

```json
[
  { "plan-card": { "plan": "@plan", "chooseLabel": "#plans.choose", "each": "@data.plans as plan", "key": "@plan.id" } },
  { "button": { "label": "#plans.choose", "when": "@state.session.chosenPlan", "on press": { "session.choosePlan": { "plan": "@state.session.chosenPlan" } } } }
]
```

| Written | Why it is wrong | What the check says | Write instead |
|---|---|---|---|
| `{ "plan-card": { ... }, "each": "@data.plans as plan" }` | `each` (or `when`, or `on press`) sits beside the block's name, so the object has two names | IR100 (`a placed block has one name`), and IR102 | Move it inside: `{ "plan-card": { ..., "each": "@data.plans as plan" } }` |
| `{ "button": { "on": { "press": "session.choosePlan" } } }` | `on` as an object is the long form. In the shorthand it reads as a setting called `on` | IR105 (`a setting called "on"`) | One key per event, with a space: `"on press": "session.choosePlan"` |
| `{ "heading": { "props": { "rank": 2 } } }` | `props`, `text` and `slots` are the long form. In the shorthand they read as a setting with that name | IR105 | Settings and words sit side by side: `{ "heading": { "rank": 2, "text": "#bio.title" } }` |
| `"text": { "$bind": "@content.title" }` | `@` is the short form of `$bind`. Inside `$bind` it becomes part of the path | IR301 | `"@content.title"`, or `{ "$bind": "content.title" }` |
| `"each": "@data.plans"` with no `as` | Each item needs a name to bind to | IR111 | `"each": "@data.plans as plan"` |
| `"each": "@data.plans as plan"` with no `key` | The page drawer keeps each item by its key, so a list that reorders or loses an item keeps the others, with their focus and typing | IR144 | `"each": "@data.plans as plan", "key": "@plan.id"` |
| `{ "use": "heading", "text": { "text": "#bio.title" }, "when": "@state.x" }` | With `use`, the node is the long form, and its values are read long too. `"#bio.title"` is then typed-in words, and `"@state.x"` plain text | IR201, IR112 | Write the whole node short, or every value long: `{ "$word": "bio.title" }`, `{ "$bind": "state.x" }` |

The same holds for a step inside `on`. `{ "action": "cart.add", "args": { "id": "@event.value" } }` is a step written long, so `"@event.value"` in it would be those letters, and the check refuses it (IR321). Write `{ "cart.add": { "id": "@event.value" } }`, or `{ "$bind": "event.value" }` in the long one.

`$bind` (or `@`) is always a value, never a key of a block. It goes where a value goes: a setting, a word, `each`, `when`, or the args of an action in `on`. What it may start with is in [where a `$bind` path can start](#where-a-bind-path-can-start).

## Cards

Every block, composite and page has a card. All the cards together are the shared list.

| Field | Meaning |
|---|---|
| `name` | Unique, kebab case |
| `level` | `atom`, `block` or `page` ([0066](decisions/0066-atoms-blocks-and-pages.md)). `molecule`, `organism` and `template` are read as `block` for one release, with a warning (IR177) |
| `purpose` | One sentence. People and AI tools search this |
| `kind` | `coded` (built in a target's own code) or `composition` (described as data) |
| `props` | The plain-data settings it accepts, as a schema |
| `text` | Its text slots. Each has `shape` (`plain` or `with-blanks`) and `required`. `requiredFor` names an event: the words are needed when a page ties that event to an action, because the control that raises it is drawn only with them (IR216) |
| `slots` | Names of the places other blocks can be put |
| `events` | Events it can raise, each with the shape of what it carries. A composition raises its own with `{ "raise": "<event>" }` |
| `local` | For `kind: "composition"`: values it holds itself, each with a `shape` and a `start`: `"local": { "marked": { "shape": "boolean", "start": false } }`. A value is either a setting the page passes in or local, never both (IR145) |
| `composition` | For `kind: "composition"`: the list of nodes that make it up |
| `distinctFrom` | Optional. `[{ "name": "...", "reason": "..." }]` says why this is not a copy of another entry |
| `aliases` | Optional. Other names people search for, such as `["modal"]` on `dialog` |
| `targets` | For `kind: "coded"`: the file that draws it on each target, such as `{ "web": "wordmark/web.ts" }`. The path is read from the folder the card is in. The file must be in the definition or in a folder named in `registerFrom`, and at most 500,000 bytes |
| `control` | For an atom: the one element it makes once and keeps, by tag, such as `"button"`, or `"self"` when it draws on its own element. A redraw never replaces it, so a behaviour can write to it (IR714, [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| `remakes` | Optional, for an atom: the settings that choose which element its control is, such as `["rank"]` on `heading`. A change to one makes the control again |
| `together` | Optional. Settings that only make sense together, or that fight, on one use. A list of `{ "if", "needs", "refuses", "why" }`: when `if` is given, `needs` must be given too and `refuses` must not be. Each names a setting (`"icon"`, given any value), one setting and its value (`{ "look": "button" }`), or one setting and a list of values, any of which meets it (`{ "grow": ["first", "last"] }`). A word of the card counts as a setting, named alone. `needs` may also be a list of these, any one of which is enough (`"needs": [{ "kind": "inline" }, { "look": "trail" }]`). A setting left out has no value, and a yes or no setting given `false` counts as left out. A bound value the rule must know is passed over. The check refuses a use that breaks a rule, and a rule that names a setting or value the card does not have (IR136). It is the one way to say this: the check holds no other list ([0039](decisions/0039-settings-that-go-together-and-a-button-size-of-words.md)) |

A page also has `route`, `content` (`{ key, shape }`) and `data` (each item names a call).

With `"handedIn": true` in `content`, the page's content comes from a real content system while the app runs. There are no content files to check. The app hands the content to the page (`renderPage(target, { content })`, or the `content` property of `ir-page`), and it is checked against `shape` there. What does not fit is said on the console, field by field, and the page is still drawn.

### Rich text

`rich-text` draws paragraphs, headings, lists and pictures from structured data, never from markup:

```json
[
  { "heading": 2, "parts": [{ "text": "Our story" }] },
  { "parts": [{ "text": "We are " }, { "text": "loud", "bold": true }, { "break": true }, { "text": "here", "link": "https://example.com" }] },
  { "item": "bullets", "parts": [{ "text": "Bread" }] },
  { "item": "bullets", "depth": 2, "parts": [{ "text": "Rye" }] },
  { "item": "numbered", "parts": [{ "text": "Order" }] },
  { "image": "landscape" }
]
```

A block with only `parts` is a paragraph. `heading` (2 to 6) makes it a heading; level 1 is the page's own title. `item` (`bullets` or `numbered`) makes it a list item, and items side by side of the same kind and depth are one list. `depth` (1 to 3) puts an item in a list inside the item before it. `image` names a registered image, drawn as the `image` atom draws it ([0014](decisions/0014-assets-registry.md)). `picture` is a picture from content, `{ "src", "alt", "width", "height" }`, drawn as the `image` atom's `picture`: only an `https:` address on a host in `pictureHosts`, with alt text ([0031](decisions/0031-content-may-supply-a-picture-address-from-listed-hosts.md)).

A part has words (`text`), which may be `bold`, have `emphasis` or a `link`, or is a line break (`break`). A link must start with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#`. Any other link is drawn as plain words, with a warning.

Bold words are drawn at the brand's `--weight-bold`. A part with a `link` may take `"opens": "new"`. `iconsize` and `icontone` give the new window symbol a step of the icon and tone scales. It follows the rules of `outside-link`: the link carries `rel="noopener noreferrer"`, draws the brand's new window symbol, and a screen reader hears the block's `newwindowlabel` words after it. With no words it opens here, and the check refuses the use (IR224). `leading` sets how far apart the lines stand, by the same steps as `text`.

`fromContentfulRichText` turns a Contentful rich text document into this shape. It keeps paragraphs, headings, bulleted and numbered lists, bold, italic, links, line breaks and embedded pictures. For a picture it first asks the `image` option, which names the registered image for an asset. When there is none and the app has resolved the asset, it becomes a content picture if its address is on a host in `pictureHosts` (the definition's list, or the `pictureHosts` option) and it has a description or title for alt text. Any other picture is a `leftOut` note. Nothing is dropped in silence: anything else (a quote, a table, a rule, an embedded entry, an underline) stays in the result as a `leftOut` note, in plain words, where it was. `rich-text` draws nothing for it and says so on the console, and `contentProblems` reports each one by where it is.

The `route` is the page's address on the site. In the sample, `/` is the landing page, `/how-it-works` explains the system, `/atoms` shows every block, `/starting-from-a-scan` gives directions for a scan of your own app, and the three demo pages are at `/demo/signup`, `/demo/pricing` and `/demo/team`. Pages link to each other with the `link` block. The `page-shell` template puts the site's bar above every page of the site, and the `demo-shell` template frames the three demo screens as one made-up product.

## The registry

Everything above an atom gets onto the shared list by being registered. A registration is two things: a card, and the code that draws the card on a target.

- An entry described as data (`kind: "composition"`) needs only its card.
- A coded entry names its code in `targets`. The generator reads every card and writes one `register` call for each into `registerOwnBlocks()` in `generated/web/registered.ts`. That function is the web target's whole list. Nothing is added to it by hand.
- The product's own blocks are registered this way. So is a company's.

### Registering from outside the product

`inregister.json` can name folders that hold more registrations:

```json
{ "targets": ["web"], "registerFrom": ["../registered"] }
```

Each folder is read like `atoms/`: every `.json` file in it is a card. In the sample, `registered/wordmark.json` is the card and `registered/wordmark/web.ts` is its web code, in a folder of its own so nothing else shares its name. The element is exported under a name made from the card's name: `wordmark` is `IrWordmark`, and `close-button` is `IrCloseButton`.

`smallWords` in `inregister.json`, `{ "least": "10px", "reason": "..." }`, lets a site have words under 12px with a warning ([words under 12px](brands.md#words-under-12px)). `fixedAtBuild`, which is experimental, says a site does not follow a registry live, so `generate` leaves out what its pages do not reach ([a site fixed at build time](using-in-a-site.md#a-site-fixed-at-build-time)). It is off unless asked for. `pictureHosts` in `inregister.json` lists the hosts a picture's address may come from when content supplies it, such as `["pictures.example.com"]`: exact host names, with no scheme, port, path or wildcard (IR829). Left out, no content picture is drawn. See [pictures from content](brands.md#pictures-from-content) and [0031](decisions/0031-content-may-supply-a-picture-address-from-listed-hosts.md).

`postGenerate` in `inregister.json` is a command to run after each accepted `register`, from the definition folder, once the generated files are written. Use it for your own steps, such as types or a bundle: `"postGenerate": "bun run build:types"`. It runs on its own, so the answer to the change does not wait for it, and it gets a short list of environment variables (`PATH`, `HOME` and the like, with `INREGISTER_VERSION` and, with `--out`, `INREGISTER_OUT_DIR`), not the service's own. How it ended is said in the log, and the change stays in whatever it does. It runs only when you start the registry on your own machine with `--run-post-generate`. That flag is refused with `--public` and when `INREGISTER_HOSTS` is set, because the command is a shell command.

`targets` in `inregister.json` lists the targets the company ships to. `generate` writes only those: `web/` for `web`, and `swift/`, `maui/` and `laravel/` for the phones. With no `targets`, it writes all of them. `wordpress/`, for [a WordPress site](wordpress.md), is written only when `wordpress` is named. When a target is dropped from the list, the next run removes the files it wrote earlier for that target and leaves every other file alone.

### Rules for a coded entry

Only atoms are coded ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). A block or a page is a composition. The check reads an atom's card and its web code ([0128](decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md)). "A site's atom" is any coded atom that did not come from the released library.

| Rule | What it refuses |
|---|---|
| IR701 | A coded card that names no code, or names a file that is not there |
| IR702 | Web code that does not export the element under the expected name |
| IR706 | The code makes a browser element that another atom covers, such as `button`, `a`, `input`, `select`, `textarea`, `h1` to `h6`, `img` or `label`. An atom may make its own `control`. Any other goes in `alsoMakes`, with a reason. The message names the atom to use |
| IR707 | The code writes or copies markup, such as `innerHTML` or `cloneNode`. A site's atom also may not name an element by a value worked out while the page runs |
| IR708 | The code has words typed in |
| IR709 | The code has a colour typed in |
| IR712 | A warning. A page uses an entry that a target named in `inregister.json` cannot draw |
| IR714 | An atom whose card names no `control`, or one that is not an element name or `self`, or a `remakes` naming no setting of the card |
| IR715 | An atom that lists a control in `alsoMakes`. Only the links of the product's `rich-text` may be there ([0068](decisions/0068-no-atom-draws-a-control-it-does-not-keep.md)) |
| IR718 | The code writes a look as text: `cssText`, a `style` attribute, or a stylesheet of its own. Setting one property by name is allowed |
| IR719 | A site's atom for a control one of the product's atoms already makes. The message names the atom to compose |
| IR720 | A coded card above atom level |
| IR721 | An atom's code makes an `ir-` element, so another atom or another of itself. Write a composition that places both ([0128](decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md)) |
| IR723 | A site's own atom that draws what the product's atoms already are, whatever its `alsoMakes` says: a whole atom (`h3`, `img`, `video`, `form`, `nav`...), parts of two atoms (`p` and `li`), or a plain element given a role such as `button` or `heading`. A chart may list the parts of one, such as `ul` and `li` for its figures. Write a composition that places both ([0137](decisions/0137-a-sites-atom-and-also-makes.md)) |

IR703, IR704, IR705, IR710 and IR711 read what a coded block was made from. They are gone, and their numbers are not used again.

The check reads the code as text, with patterns. It does not run it. It reads the files the code imports from its own folder too.

### Other names

`aliases` on a card lists other names people use for it. An alias may not be the name of an entry, and two entries may not share one (IR119). A block your definition registers may take a released block's other name, such as `chip` for the released `tag`: yours wins and the check warns (IR133). When a page uses a name that is not on the list and is an alias, the IR101 message names the real block.

### Left out on purpose

`left-out.json` lists things the list does not have, with the reason:

```json
[
  {
    "name": "hover-card",
    "aliases": ["hovercard", "preview-card", "hover-popover"],
    "reason": "Content that shows only when the pointer rests on something cannot be reached by keyboard or by touch.",
    "instead": "Open the content from a button that a person presses.",
    "use": ["popover"]
  }
]
```

- When a page asks for a left-out name, or one of its other names, the check says so with the reason and what to do in its place (IR120).
- Every name in `use` must be on the list (IR121).
- A company may still register a block under a left-out name. Then the name is on the list, and the check passes.

### Which targets can draw an entry

A coded entry can be drawn on a target when its card names code for that target and the file is there. An entry described as data can be drawn where everything it uses can be drawn. The generator writes this into the shared list, and the check uses it for IR712.

## Nodes

A node places one entry inside a composite or a page.

```json
{
  "use": "plan-card",
  "each": { "$bind": "props.plans" },
  "as": "plan",
  "key": { "$bind": "plan.id" },
  "props": { "plan": { "$bind": "plan" } },
  "text": { "chooseLabel": { "$word": "plans.choose" } },
  "on": { "press": { "action": "session.choosePlan", "args": { "plan": { "$bind": "plan.id" } } } }
}
```

| Field | Meaning |
|---|---|
| `use` | The name of an entry at a lower level |
| `props` | Values for its props. A value is a literal, or `{ "$bind": "path" }`, which may pass through a named helper with `via` |
| `text` | Values for its text slots. **Never a literal.** See below |
| `slots` | For each named slot, a list of nodes |
| `each`, `as` | Repeat the node once per item of a list, calling each item `as` |
| `when` | Show the node only when the bound value is truthy |
| `otherwise` | With `when`: a list of nodes drawn in the node's place while the value is not truthy, such as a placeholder icon for an entry with no logo. It sees the same loop names as the node. When `when` reads shared state, the two take turns as it changes. Without `when` it is refused (IR136, by the same rules as a card's `together`, written once for every node) |
| `on` | For an event the entry raises, what it does: a named action to ask for, or a step a composition answers itself (`set`, `raise`, `open`, `close`). A list of them runs in order. See [several steps for one event](#several-steps-for-one-event) |
| `outlet` | Used in place of `use`. Marks where the parent's own slot content goes. With `pick`, inside an `each`, only the blocks the page keyed to that item (IR351). In a page's own composition, with the name in the page's `slots`, it is one empty place the site fills ([0106](decisions/0106-a-page-keeps-a-place-for-the-sites-own-content.md), IR187) |
| `container` | Makes what the node draws a size container, like Tailwind's `@container`. `true` for one with no name, or a name such as `"page"`, like `@container/page`. Blocks inside can follow its width |
| `enter`, `leave` | How what the node draws arrives and goes when `when` turns on and off: `none`, `fade`, `rise` or `slide`. Time and pace are the brand's motion settings, and nothing moves for a person who asked for less motion. A block that is going is out of reach (`inert`) until it is gone |
| `enterOn` | When `enter` plays. `draw`, the default, plays it each time the node is drawn: on the page's first paint, and each time `when` turns it on. `view` waits, unseen, until the node first comes into view. Nothing waits for a person who asked for less motion, on a page drawn on a server, or in print. Only with `enter` (IR136) |
| `stagger` | With `each` and `enter`: each item starts its `enter` one step of the brand's `stagger` scale (`short`, `regular`, `long`) after the one before, so cards arrive one after another. It counts no further than the eighth item. A step the scale does not have is IR105; without `each` or `enter` it is IR136 |
| `print` | Whether what the node draws is on paper, on any block: `hide` keeps it off paper, `only` shows it on paper and never on screen (a phone number for the printed page), `show` prints a block its card hides in print, such as a closed drawer, which then prints its panel as page content. Left out, the card decides: controls, navigation and overlays are hidden, content prints (IR140, [0032](decisions/0032-print-looks-are-brand-settings.md)) |
| `screens` | The screen widths what the node draws is shown at, on any block, by Tailwind's breakpoints: `lg` shows it from that width up, `max-lg` only below it, and so for `sm`, `md`, `xl` and `2xl`. At other widths it is not there for anyone: not seen, not reached by the keyboard, not read by a screen reader (IR185, [0100](decisions/0100-a-node-may-be-shown-at-some-screen-widths.md)). Leave out only what a narrow screen can do without, such as a side picture, or give the same thing another way there (WCAG 1.4.10). On paper the width of the page counts |
| `part` | `true` draws what the node draws as a part of its own, inside a shadow root, apart from the page's CSS, with the page's one shared atoms stylesheet adopted there. Only at the root of a whole part: never inside a list, term list, table, form, field group, tabs or another block that owns what it holds, and no label, hint or error may point at a field across its edge (IR141, [0051](decisions/0051-several-parts-on-one-page.md)). With no shared sheet installed, as on a server, the part draws in the page |
| `handle` | Names this part of the composition, such as `"title"`, so a bind in the same composition can point at it with `@handle.title`. The bind gives the part's id, for a field's label, hint or error and for ARIA links such as `aria-labelledby` and `aria-controls`. No one types an id: it is made from the part's address, so the same composition drawn twice on a page gets two ids, and a server and a browser make the same one. Lowercase letters, digits and hyphens, once per composition (IR143); a pointer at a handle the composition does not have is refused (IR304). See [handles](#handles-name-a-part) |
| `reach` | On a use of a composition: settings for the parts it names with `handle`, by handle and setting, as `{ "choice": { "tap": "roomy" } }`. Written in the shorthand as `"choice.tap": "roomy"`. See [a use sets a setting on a handle](#a-use-sets-a-setting-on-a-handle) |

A part shown by `when` or `each` may go while it holds focus, such as a bar that closes when its own button is pressed. Focus then moves to the first thing to press after where it was, or else the last one before it. A press that opens a window keeps its focus there. The rest of the press's steps still run.

### Looks on one use

A look set on one use is a named step of a brand scale, never a value ([0024](decisions/0024-per-use-looks-are-named-steps.md)). It is written in `props`, as any other setting, in a page, a composition or a block's own composition:

```json
{ "button": { "tap": "roomy", "emphasis": "secondary", "label": "@content.samples.button" } }
```

`tap` sets the least size of what a person presses, for this one use, from the brand's `--tap-compact` or `--tap-roomy`. Left out, the block reads the brand's `--tap-min`. A step that is not on the scale is refused (IR105), as is a typed-in size (IR125). The scales and their steps are in [brands](brands.md#scales), and the tap steps in [A tap size for one use](brands.md#a-tap-size-for-one-use).

### Text values

No block holds any words, and no structure may hold a literal string as text. A text value is one of:

- `{ "$bind": "content.title" }`: take the words from content, from data, or from the parent's own text slot.
- `{ "$word": "signup.submit" }`: use a shared word.
- `{ "$word": "role", "select": { "$bind": "person.role" } }`: pick one of a family of shared words from data. This reads `role.owner`, `role.editor` and so on.
- `{ "$word": "team.count", "values": { "count": { "$bind": "props.people.length" } } }`: a sentence with blanks. The word has one form per number case.

### Where a `$bind` path can start

| Start | Where it is valid | What it is |
|---|---|---|
| `props.` | Inside a composite | The composite's own props |
| `text.` | Inside a composite | The composite's own text slots |
| `content.` | Inside a page | The page's content |
| `data.<name>.` | Inside a page | The result of a call the page lists under `data`. A node that reads it is drawn once the call answers |
| `status.<name>` | Inside a page | Where that call is: `pending`, `ready` or `error` ([0046](decisions/0046-a-page-draws-before-its-calls-answer.md)) |
| `state.<name>.` | Inside a page **only** | Shared state from an owner's file in `state/`, such as `state.session.chosenPlan` |
| `<as>.` | Inside a repeated node and its children | The current item |
| `handle.<name>` | Inside a page or a composite | The id of the part of the same card that carries `"handle": "<name>"`. A part an `each` repeats is pointed at from inside that `each` ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| `local.<name>` | Inside a composite that declares it under `local` | A value the composite holds itself, one per drawn copy. Not in the state registry (IR309) |
| `slots.<name>` | Inside a composite with that slot | Whether the use gave the slot anything. With `when`, a box around an outlet is left out when its slot is empty ([0055](decisions/0055-looks-for-slotted-content-on-atoms.md)) |
| `open.<handle>` | Inside a page or a composite | Whether the overlay with that handle is open on the overlay stack |
| `overlays.open`, `overlays.count` | Anywhere | Whether any overlay on the page is open, and how many |
| `event.` | Inside `on` args | What the event carried |
| `args.` | Inside an action's `sets` | What the action was given |
| `result.` | Inside an action's `sets`, when the action has a `call` | What the call gave back |

`length` on a list gives its size.

### Handles name a part

A field and its label are tied by an id. A typed-in id clashes the moment the composition is used twice on a page. A handle names the part instead, and the runtime makes the id ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)):

```json
{
  "stack": [
    { "field-label": { "for": "@handle.size", "text": "@text.label" } },
    { "select": { "handle": "size", "field": "@handle.size", "name": "size", "children": [{ "outlet": "options" }] } }
  ]
}
```

- **At the door.** A handle is used once in its composition (IR143), and a pointer at a handle the composition does not have is refused (IR304). Each composition has its own handles.
- **By construction.** A part's address is the registry, the composition's registered name, the composition's place in the page tree, and the handle. A part an `each` repeats adds its place in the list. No two parts have the same address.
- **At run time.** The id is a short hash of that address, such as `ir-size-1x9k2m0b`, so a server and a browser make the same id with no counter. The runtime checks the id is free before using it: in development and in CI a taken id stops the drawing with a message; in production it is said once in the console and the page still draws, as for a second stylesheet ([0051](decisions/0051-several-parts-on-one-page.md)).

Where the id goes: when the part's own setting is given its own handle, as a field's `field` is above, the atom puts the id on its control. Otherwise the id goes on the block's element, or on the one element a composition draws.

### A use sets a setting on a handle

A composition is an open arrangement ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 6). A use may set any setting on any part the composition names with a `handle`, written `<handle>.<setting>` beside the use's own settings:

```json
{ "select-field": { "name": "size", "label": "#samples.size", "choice.tap": "roomy" } }
```

In the long form it is `"reach": { "choice": { "tap": "roomy" } }`. [Compositions](reference/compositions.md) lists the parts each composition names.

- **Held to the same rules.** The value meets every rule a setting on a use of that block meets: a step of the brand (IR105), never a typed-in size or colour (IR125), settings that fight (IR136, counting what the composition wrote on that part), and every floor, such as words that must be readable (IR513).
- **It takes the place of what the composition wrote** for that one setting of that part. Everything else the composition wrote stays. A bind is read where the use is written, so a page can pass its own content or state.
- **Only the composition's own parts.** A part the page puts in one of the composition's slots is the page's, and is set on its own use. A composition inside the composition keeps its own handles.
- **Refused** (IR305): a handle the composition does not have, a setting the part does not take, a block with code (it has no handles), and a setting the composition ties to a part's id, such as a select's `"field": "@handle.choice"`, which keeps its label tied to it.
- **One way to one setting** (IR306). When the composition also offers a setting of its own that reaches the same setting of the same part, by binding it (`"tap": "@props.size"`), a use that sets both is refused, so the two never both apply in silence. Set one.
- **`passes` is retired.** A coded card's `passes` ([0052](decisions/0052-a-block-passes-a-setting-to-a-control-it-draws.md)) listed what a use may reach; a handle reaches any setting, and a lock lists only what it may not. Every block that drew a control of its own is a composition now, so a card that still writes `passes` is refused (IR142), with the fix to name the part with a handle or lock the setting. A composition may still offer a setting of its own for one part, as the popover's `buttontap` is bound to its button's `tap`.

### The owner locks a setting

The product's compositions ship open. The **application owner** may lock a setting in their own registry, in `locks.json` at the root of their definition, with a reason in one plain sentence:

```json
{
  "select-field": {
    "choice.tap": "Our forms keep one control height, so rows line up."
  }
}
```

The check then refuses a use that sets it, and says the reason (IR308). That counts a setting of the composition that reaches it too, such as `size` bound to `choice.tap`. A lock that names nothing real is refused (IR307): each key names a composition, one of its handles and a setting that part takes. The file is never read from a released library, and the composition's card is never changed, so a lock is the owner's alone. The drift scanner reads it too: host CSS that reaches a locked setting is told it is locked, and why.

Through the door, `locks` in MCP `register` writes the file. Only the maintainer may send it (IR905), because a lock any writer could lift would hold no one. A lock that a page or composition already breaks is refused, and the answer names each use to change first (IR308).

### A page draws before its calls answer

A page is drawn at once. Each call it lists under `data` answers on its own, and only the parts that read it fill in. A node that reads `data.<name>` in its `each`, `when`, settings or words is not drawn until that call is `ready`, so nothing is drawn half filled. Show a busy part while it waits, and a message from words if it fails, with `when` on `status.<name>`:

```json
{ "busy": { "label": "#team.loading", "when": { "@status.people": "equals", "to": "pending" } } },
{ "alert": { "tone": "danger", "headline": "#team.failed", "toneword": "#team.failed.tone", "when": { "@status.people": "equals", "to": "error" } } },
{ "team-list": { "people": "@data.people", "title": "@content.title" } }
```

A failed call never leaves a part busy: its status becomes `error`, and the parts that read its data stay empty. A call gives up after its `wait`.

#### What a person is told about a call

What is said while a call waits, when it fails and when it found nothing are words of the page, like any other. They have no names of their own, as a constraint's words have ([0140](decisions/0140-messages-apart-from-constraints.md)): "no orders yet" and "no one matches that name" are both an empty list, and only the page knows which it means.

| What happened | Drawn when | Say it with |
|---|---|---|
| Waiting | `{ "@status.people": "equals", "to": "pending" }` | `busy`, with a `label` |
| Failed | `{ "@status.people": "equals", "to": "error" }` | `alert`, with a way to try again when there is one |
| Found nothing | `{ "@data.people": "equals", "to": [] }` | `text` or a block of your own. It reads the data, so it is not drawn before the answer is there |

They follow the registry as every word does: change one there and each open page changes, in each language. A composition used on many pages takes them as text slots, such as `loading` and `failed` on the `paged-list` recipe.

### Shared state is read by pages only

Library blocks and composites take what they need as props. They never read shared state themselves. A page reads it and passes it down:

```json
{ "use": "pricing-table", "props": { "plans": { "$bind": "data.plans" }, "chosenPlan": { "$bind": "state.session.chosenPlan" } } }
```

A `state.` path inside a composite is an error (IR303). The fix is to give the composite a prop for the value and let the page pass it in, or, when only the composite uses the value, to declare it under `local`. The shape of a `state.` bind comes from `contract/state.json`, and it must fit the prop it feeds. When shared state a page reads changes, only the places that read it are brought up to date. Nothing is drawn again, so a field keeps its focus and what a person typed.

### A composition owns its own values and events

Every value has one owner ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 4). A value the page decides is a setting. A value only the composition changes, such as whether its own part is marked, is **local**:

```json
{
  "name": "marker",
  "local": { "marked": { "shape": "boolean", "start": false } },
  "events": { "marked": {} },
  "composition": [
    {
      "stack": [
        { "text": { "text": "@text.on", "when": "@local.marked" } },
        { "button": { "label": "@text.label", "on press": { "set": { "local.marked": true } } } },
        { "button": { "label": "@text.tell", "on press": { "raise": "marked" } } }
      ]
    }
  ]
}
```

- Each drawn copy has its own local values. They are not in the state registry, and nothing outside the composition reads them.
- Setting one brings up to date only what reads it, so a focused field elsewhere keeps its focus and what was typed.
- A name is a setting or local, never both (IR145). A read or a set of a value the card does not declare is refused (IR309).
- `{ "raise": "<event>" }` raises an event the card lists (IR146). The page answers it with `on`, as it answers an atom's.
- A composition cannot close an overlay it does not hold. When a `drawer` or `dialog` holds a composition, the composition raises an event, `{ "button": { "label": "@text.done", "on press": { "raise": "done" } } }`, and the one that opened the overlay closes it: `{ "filters": { "on done": { "close": "menu" } } }`. A link needs none of this: it goes where it says and closes the overlay it is in.

### Several steps for one event

An event may do more than one thing. Write a list, and the steps run in the order written:

```json
{ "button": { "label": "@text.save", "on press": ["team.save", { "set": { "local.saved": true } }, { "raise": "saved" }, { "close": "edit" }] } }
```

In the long form it is `"on": { "press": [{ "action": "team.save" }, { "set": { "local.saved": true } }, { "raise": "saved" }, { "close": "edit" }] }`.

- **Each step is held to its own rules**, the ones it meets alone: an action that exists and what it takes (IR110, IR113), a local value the card declares (IR309), an event the card lists (IR146), an overlay by its handle (IR147, IR304), and a second overlay that is not stacking (IR148). A problem names the step's place, such as `on.press[1]`.
- **An action is waited for.** When an action runs for a while, the steps after it run once it has worked, and not at all if it fails. So `["team.save", { "close": "edit" }]` closes the window only once what was in it is saved. A button shows it is working until the whole list has run. "Worked" means the action ended as `done`: one that failed, had a field not filled in, took too long, was replaced by a newer run or was not known stops the list ([0093](decisions/0093-buttons-that-share-a-save-are-held-together.md)). What ran before it is not undone.
- **A control goes back when its save did not work.** A `toggle-button`, a `switch` and a `checkbox` turn over at the press, and a `select`, a `slider` and a `radio` show the new choice. If an action the press started did not work, the control shows what the page's data says again, and a set of radios goes back as a whole. A list with `pick-option` does the same. Bind `pressed`, `checked` or `value` to the data. A field a person types in keeps what was typed. One bound straight to a local value stays as pressed.
- **A raise is not waited for.** The steps after a `raise` run at once, whatever the page does with the event. To close a window only once a save has worked, write the close after the action itself, in the same list.
- **Each step reads the page as it is when it runs.** A `raise` after a `set` carries the new value.
- A `close` or a `set` to false in a list counts as the way out of a `trap-focus` (IR153), and a `raise` in a list counts as raising the event (IR155).
- An empty list, or a list inside a list, is refused (IR160).

### When a step acts

A step may say when it acts, beside what it does ([0156](decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md)). A search box can hold what is typed at once, and ask once the person pauses:

```json
{ "text-field": { "name": "words", "label": "#books.search", "behaviours": [{ "live-value": { "value": "@local.words" } }],
  "on value": [{ "set": { "local.words": "@event.value" } }, { "debounce": 300, "books.search": { "words": "@event.value" } }] } }
```

- `debounce` acts once the event has been quiet for that long. `throttle` acts at once, then at most once in that time. `delay` acts that long after each event. Each is in milliseconds, from 100 to 2000, and a step has one of them.
- `"once": true` acts the first time only, for as long as the block is drawn. It goes alone or with one of the three.
- An action that takes nothing is written with an empty group: `{ "debounce": 300, "books.refresh": {} }`.
- A step that waits does not hold up the steps after it. It reads the page as it is when it acts, and does nothing if its block or its page has gone. So save what must not be lost on `change` or on a press.
- A press never waits, and a window never opens or closes late (IR161). For something that goes by itself, use `timed-dismiss`.

### Copy and share

Two behaviours for a button. `copy-text` copies the words it reads. `share-link` opens the device's own way to share a link, or copies it where there is none. Each says what came of it, so the page can say so in a live region:

```json
{ "button": { "label": "@text.copy", "behaviours": [{ "copy-text": { "text": "@props.code" } }],
  "on copied": { "set": { "local.said": "copied" } }, "on failed": { "set": { "local.said": "failed" } } } }
```

### Which behaviour does what

The whole list, with the behaviour, the atom or the browser that does each thing, is in record [0165](decisions/0165-the-whole-list-of-behaviours.md). Each behaviour's reads, events and keys are in [the behaviours reference](reference/behaviours.md). To see one at work, start from its recipe:

| To do this | Behaviour | Recipe |
|---|---|---|
| Arrows through a tree | `tree-keys` | `tree` |
| Tick a range of rows with Shift | `tick-range` | `data-grid` |
| Turn typed words into tags, and take one away by a key | `tag-entry`, `remove-item` | `tag-field` |
| Open a menu by a second press or a held finger | `open-context` | `context-menu` |
| Move the buttons that do not fit into a menu | `fold-overflow` | `action-row` |
| Make a picture larger and move it | `pan-zoom` | `zoom-picture` |
| Send a card from one list to another | `move-between` | `board` |
| Change how two parts share their width | `resize-parts` | `split-view` |
| Say how many letters are left | `count-left` | `counted-text-area` |
| Ask before unsaved work is lost | `hold-unsaved` | `edit-form` |
| List what is wrong in a form | `gather-errors` | `checked-form` |
| Mark the link to the section in view | `mark-in-view` | `page-contents` |
| Add more to a list by a button | `show-added` | `load-more-list` |
| Warn before time runs out, and give more | `time-left` | `time-limit` |
| Fill the screen, and keep it on | `full-screen`, `keep-awake` | `stage` |
| Two ends of a range that cannot cross | `keep-apart` | `range-slider` |
| Change words in place | `edit-keys` | `inline-edit` |
| Drop or paste a file | `drop-files` | `drop-zone` |

A drag, a swipe or a held finger is never the only way. Each of these has a button or a key that does the same.

### Buttons that share one save

A button holds itself while its own press is saving. When two buttons change the same thing, such as a star and a pass on one row, put the behaviour `hold-together` on the `row` or `stack` round them. While either saves, both are held:

```json
{
  "row": {
    "behaviours": ["hold-together"],
    "children": [
      { "toggle-button": { "label": "@text.star", "icon": "star", "mark": "filled", "on change": { "raise": "star" } } },
      { "button": { "label": "@text.pass", "on press": { "raise": "pass" } } }
    ]
  }
}
```

The page ties `star` and `pass` to two actions, each with the row's id. Only that row is held. A held button ignores presses, keeps focus and says `aria-busy` and `aria-disabled` after the brand's wait. It shows no reason and does not move, and the spinner stays on the button that was pressed. All are free when the save ends, worked or failed, and when the page is left. The check refuses it round a whole list, round one button, and round another control that saves (IR158, [0093](decisions/0093-buttons-that-share-a-save-are-held-together.md)). In a table, put both buttons in one cell.

### The overlay stack

Dialogs, drawers and sheets are `overlay` atoms, and one overlay stack, in UI-only state, owns which are open ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 4). Neither the page nor the overlay keeps a copy of "open".

```json
{ "button": { "label": "#team.edit", "on press": { "open": "edit" } } },
{ "edit-dialog": { "handle": "edit", "title": "#team.edit" } }
```

- An overlay registers by its handle (IR147). A composition whose root is one overlay, placed with a handle, is that overlay to the page.
- The page asks the stack to open it with `{ "open": "<handle>" }`. The overlay asks it to close itself: when the browser closes it, when it is dismissed, and on `{ "close": "<handle>" }`.
- A second overlay is refused while one is open unless it has `"stacking": true`, such as a confirm on top of an edit dialog (IR148 where the check can see it).
- Escape closes only the top overlay. Focus returns to what opened each one, in order. The page behind does not scroll while any is open, counted once. Back closes the top overlay: each open overlay adds one history entry.
- `@open.<handle>` says whether one is open, and `@overlays.open` whether any is. Code reads the same with `overlayStack()`.
- A site's code opens and closes by the same handle: `overlayStack().open('search')`, `.close('search')` and `.isOpen('search')`. It never needs to press a button by its words. Two overlays with one handle open neither.
- Code may close an overlay and move to another page at once. The move stays: the stack takes its history entry back a moment later, and only while the browser is still on it.
- A `dialog` with `"stacking": true` opens over an open drawer, such as a sign-out question asked from a phone menu. It closes first, and focus goes back in order.
- An overlay is named by a `label`, or by `"labelledby": "@handle.title"` pointing at a heading inside it (IR149).
- Popovers and menus are not on the stack: the browser's own light-dismiss holds them.

### Helpers and `via`

A structure never holds a formula. A computed value is a **named helper**: a small pure function with a name, shapes and worked cases. A bind may pass its value through one:

```json
"picked": { "$bind": "plan.id", "via": "equals", "args": { "to": { "$bind": "props.chosenPlan" } } }
```

- `via` names a helper in `helpers.json`.
- `args` are what the helper is given besides the value. Each is a literal or another bind. They must fit the helper's `takes`.
- What the bind then gives is the helper's `returns`, and that must fit whatever the bind feeds. `equals` returns yes or no, so it can feed a yes/no prop or a `when`, and it cannot be used as text.

`helpers.json` maps a name to a helper:

```json
{
  "equals": {
    "purpose": "True when two values are the same.",
    "takes": { "type": "object", "properties": { "to": {} }, "required": ["to"] },
    "returns": { "type": "boolean" },
    "cases": [
      { "value": "a", "args": { "to": "a" }, "gives": true },
      { "value": "a", "args": { "to": "b" }, "gives": false }
    ]
  }
}
```

The definition holds no code for a helper. Each platform writes its own version, and proves it by running every one of the `cases`: the helper passed `value` with `args` must give `gives`. A helper needs at least one case, and every case must fit `takes` and `returns`. The web's versions are in `packages/web/src/helpers.ts`, and `packages/web/test/helpers.test.ts` runs the cases.

- `value` (optional) is the shape of what the helper is passed. A bind whose value does not fit is refused (IR317), so `count` cannot be passed a yes or no. A case whose `value` is `null` stands for a value left out, which every helper must take.
- `keepsShape: true` says the helper gives back the shape of its value, such as a list of rows with some kept. The check then reads the bind's shape from its value, so the rows can be set into a local value that holds rows, and not into one that holds keys (IR309). `grid-rows` does the same by the part asked: with `rows` the check reads each row's own shape, so a card may read `@row.title`, and with `keys` it reads a list of words.

#### Operations on lists, numbers and groups

A small closed set of helpers works on lists, numbers, groups and yes or no ([0069](decisions/0069-a-small-set-of-named-operations-composed-through-args.md)). Each is named, pure and proved by its cases, and they compose: an arg may be another bind with its own `via`. The full list, with every case, is in [the helpers reference](reference/helpers.md).

| Kind | Helpers |
|---|---|
| Lists | `kept` and `dropped` (the items whose key is, or is not, among `keys`), `added` (the items of `with` put at the end, none twice), `keys`, `count`, `taken` (part of a list, `from` a place for a `count`), `total` (of the numbers in a list, or of one field of its items with `of`), `grouped` (`by` a field, with a `total` of another in each group), `at`; and `holds`, `holds-all`, `holds-part`, `toggled`, `moved`, `ordered`, `place-of` |
| Numbers | `plus` (`by`, then held between `least` and `most`), `compare` (`is` one of below, at-most, above, at-least, `than` another) |
| Groups | `at` (a field by its `key`), `with-field` (one field set `to` a value) |
| Yes or no | `not`, `equals`, `match` |

In the list helpers an item is known by its `key` field, as words, or by itself when it has none. So the same helpers serve a list of keys and a list of rows.

Draw each side of a transfer list as a `list` of `"kind": "bare"` holding checkboxes, named with `labelledby`: it carries the `list` and `listitem` roles itself. The `transfer-list` recipe is one made this way, with pages and a table form, and `transfer-tree` is its tree form. A transfer list moves every ticked row to the other list in three steps. Each step reads the values as the step before left them:

```json
"on press": [
  { "set": { "local.right": { "@local.right": "added", "with": { "@local.left": "kept", "keys": "@local.ticked" } } } },
  { "set": { "local.left": { "@local.left": "dropped", "keys": "@local.ticked" } } },
  { "set": { "local.ticked": [] } }
]
```

A stepper marks a step done when its place is before the current one. The value of a bind is always a path, so when both sides are worked out, put the plain one first: here the current step is compared with the step's place.

```json
"when": { "@props.active": "compare", "is": "above", "than": { "@step.key": "place-of", "in": "@props.steps" } }
```

### A helper of your own

**Move every site that follows this registry to release 0.12.0 first.** An older release has nothing to run a helper of your own with, and a page that uses one does not draw. The registry cannot see which release a site runs. It says this once, when it takes the first one.

When a page needs the same nested helpers in several places, give them one name. A site's own helper is a list of steps, each one of the product's helpers, and never code ([0084](decisions/0084-a-sites-own-helper-is-steps-not-code.md)). It is in `helpers.json`, and a change to it goes through `register` like any other:

```json
"stock.tone": {
  "purpose": "The tone of a stock count: few or enough.",
  "value": "integer",
  "takes": { "few": "integer" },
  "returns": "warning | success",
  "steps": {
    "low": { "@value": "compare", "is": "below", "than": "@args.few" },
    "tone": { "@steps.low": "match", "to": true, "then": "warning", "else": "success" }
  },
  "gives": "@steps.tone",
  "cases": [
    { "value": 3, "args": { "few": 5 }, "gives": "warning" },
    { "value": 9, "args": { "few": 5 }, "gives": "success" }
  ]
}
```

A page uses it as it uses any other: `{ "@item.left": "stock.tone", "few": 5 }`.

- Use `find` first. The product, or this site, may have one already. The same steps under two names are refused (IR327).
- The name has a dot in it, such as `stock.tone`. The product's never do.
- A step passes one value through one helper. It reads `@value`, `@args` and the steps above it, and nothing else (IR322). Hand it anything more as an arg, where the page uses it.
- The registry runs every case, and refuses a wrong answer (IR325). Cover each kind of answer.
- It may not reach itself (IR323), and has limits so it cannot slow a page or fill its memory (IR324): 6 steps, 12 with the helpers inside written out, an answer that holds an input at most 4 times, 12 small cases and 4,096 characters. It may use another of your own, and that one uses only the product's. A site may have 50.
- It has a `purpose` in words (IR184), and a case may name only a language your definition has (IR313).
- Each value that goes through it may do only so much work, counted as it runs. Past that the one value is empty, the rest of the page draws, and the console names the helper and the page. No ordinary value comes near it: sorting 5,000 names is under a twentieth.
- A field to read, such as the `key` of `at`, is typed in the step. One made while the page runs is treated as a secret on its way to an address (IR661).
- It gives a name such as `warning`, never words to show (IR201). For words, pick a shared word by it: `{ "$word": "stock", "select": { "$bind": "item.left", "via": "stock.tone", "args": { "few": 5 } } }`, with `stock.warning` and `stock.success` in every language.

It is for small work on what a page already has. It cannot loop, multiply, or make a new value for each item. A real calculation belongs to a backend: make it a call.

#### An icon picked by data

A free icon name is never read from data. The registry checks that every brand has every icon a page can draw, and a release carries only those, so it must know each name first ([0015](decisions/0015-agnostic-icon-atom.md), IR806). A type of `string:icon` on a field of state or of a call does not change that: the value arrives later.

A closed list is enough. Where the shape the name is read from lists its values, the name can be bound, and every brand is held to each of them ([0212](decisions/0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md)). The shape may be a setting of the card, a field of the items a list repeats, the page's content or a call's answer:

```json
"props": { "places": [{ "id": "string", "icon": "house | search | user" }] }
"icon": { "each": "@props.places as place", "key": "@place.id", "name": "@place.icon" }
```

Otherwise read the data, and type every name it can pick. For two or three, nest `match`:

```json
"icon": { "name": { "@task.status": "match", "to": "done", "then": "circle-check",
  "else": { "@task.status": "match", "to": "todo", "then": "circle", "else": "timer" } } }
```

For more, or when several pages need it, write a helper of your own whose `returns` lists the names, such as `"returns": "circle | circle-check | timer"`, and bind through it: `{ "@task.status": "task.icon" }`. One node for each icon, each with `when`, works too.

## Words

Words may be split by area so that changing one word means reading one small file: put `words/<language>/<area>.json` files in place of `words/<language>.json`, such as `words/en/nav.json` for every `nav.*` key. Both layouts read the same, and the registry writes the layout it finds, touching only the areas a change names. Use `get` with `words` to look a word up without opening any file.

`words/<language>.json` maps a key to a string, or to number forms:

```json
{ "signup.submit": "Sign up", "team.count": { "one": "{count} person", "other": "{count} people" } }
```

Every language must have every key. A word with number forms must give every form its language needs. English needs `one` and `other`. Spanish and French need `one`, `many` and `other`.

### The product's own words

The product has words of its own, in English, Spanish and French: `format.missing`, `format.ordinal`, and `constraint.<rule>` for every rule. They are under every definition ([0139](decisions/0139-the-base-of-words-is-the-products.md)), so a site need not write them. Give your own under the same key, or under `constraint.<name>` for one constraint, to say it your way. In a language the product does not ship, write them yourself.

### Regions

Dates, money and numbers are written for the reader's region as well as the language: 3 February in New Zealand, February 3 in the United States. Say in `inregister.json` which regions you write for, and which one a page is for when nobody gives it one ([0164](decisions/0164-regions-register-through-the-door.md)):

```json
{ "regions": ["NZ", "AU", "US"], "defaultRegion": "NZ" }
```

- Both may be left out. Then the language alone decides.
- A region is two capital letters (`GB`, not `UK`), or the three digits of a wider area, such as `419` for Latin America. A code that is not one, or one listed twice, is refused (IR228). So is a default that is not listed (IR229).
- The reader's own region wins: `<ir-page region="AU">`, or `region` in `renderPage` and on a server. A region you did not list is still written for.
- A region changes how a value is written, never which words are shown. For other words, add a language such as `pt-BR`.
- A region is the reader's or the page's, never a brand's ([0054](decisions/0054-a-fourth-layer-content-language-and-region.md)).

### Words the app's own code reads

The check warns about a word nothing uses (IR214). It knows the words pages, composites and images ask for. It cannot see the words an app's own code reads, such as the label of a menu the app draws itself. List those in `app-words.json`, at the top of the definition:

```json
{ "keys": ["header.menu", "footer.*"] }
```

Each item is a key, or a family written `area.*`, which counts every key that starts with `area.`. A listed key or family that matches no word is a warning (IR217), so the list does not go stale when a word is renamed or removed.

Write the list by hand, or have a script write it from the app's code: any tool that can find the keys the app passes to its word lookup can write this file. The scanner (`@inregisterai/scan`) does not write it yet.

In Spanish and French, `many` is the form for very large round numbers, such as a million ("1.000.000 de personas"). The sample gives `many` the same text as `other` for `team.count`. That is fine for a prototype with a team of three, and a real product would write the proper form.

## Screen sizes and layout widths

Layout sizes are Tailwind's defaults, used by their Tailwind names, so they mean what a Tailwind user expects. They are not brand values.

| Name | Breakpoint (screen width) | | Name | Container size |
|---|---|---|---|---|
| `sm` | 40rem | | `3xs` to `xs` | 16rem to 20rem |
| `md` | 48rem | | `sm` to `xl` | 24rem to 36rem |
| `lg` | 64rem | | `2xl` to `4xl` | 42rem to 56rem |
| `xl` | 80rem | | `5xl` to `7xl` | 64rem to 80rem |
| `2xl` | 96rem | | | |

- A setting with the format `columns` follows one of three things, written the Tailwind way:

| Written | Follows | Example meaning |
|---|---|---|
| `"1 md:2 xl:3"` | The screen, at Tailwind's breakpoints | One column, two from 48rem of screen, three from 80rem |
| `"1 @md:2"` | The nearest container around the block | Two columns once that container is 28rem wide |
| `"1 @3xl/page:2 @6xl/page:3"` | The container named `page` | Two columns once `page` is 48rem wide, three from 72rem |

- A container is any node in a page or composite marked with `container`. It is a node field, like `when`, so it works on any block, composite or registered block, and no card has to declare it. Put it on a block that fills the width it is given, such as `container`, `stack` or `card`, not one that shrinks to fit its words.
- The check refuses a container name that is not lower-case words joined by "-" (IR123), and a value that follows a named container no page or composite names (IR124).
- On the web, a value that follows the screen is drawn with Tailwind's own classes. One that follows a container is measured against that container's width, the way a container query measures it. A named container also gets the CSS `container-name`, so any stylesheet can query it with `@container page (...)`.
- `container` holds a page to a width, centred, stepping up at each breakpoint like Tailwind's `container`, up to its `max`. With `frame`, a step of the brand's frame scale, it takes the whole width it is given up to that step instead, so a page column can be the width a design measures. A `together` rule on the card says `frame` fights `max` and `widen: step` (IR136).
- `columns` with `proportions` puts two columns side by side from the screen size `split` names (`md` when it is left out), and one below it. Its `together` rules say `split` and `stick` need `proportions`, and `proportions` fights `min` and `columns` (IR136). `frame` caps the columns at a step of the frame scale, centred.
- A space setting written `scale:space per screen` on a card (the gap of `stack`, `row` and `columns`, and the padding of most of the atoms that hold others) takes a step, or a step for the smallest screen and then a step at each screen size where it changes: `"paddinginline": "5 lg:6"` is step 5, and step 6 from `lg` up. Every part is a step of the scale (IR105), never a length (IR125). On the web each part is a class from the brand stylesheet, such as `ir:lg:ir-paddinginline-6` (record 0045).
- `size` and `leading` on `text` and `heading`, and `titlesize` and `titleleading` on `dialog` and `drawer`, take a step per screen the same way: `"size": "small lg:body"` is the small step on a phone and the body step from `lg` up ([0049](decisions/0049-type-per-screen-and-a-backdrop-apart-from-the-frame.md)). Each part reads the same brand setting at every screen size, so the readability floors on that setting (IR512) hold at every screen size too. A typed-in size per screen, such as `"18px lg:20px"`, is refused (IR125).
- `row` takes `spread` (`start`, `center`, `end`, `apart`, `around`, `evenly`) for where its items sit along it, and `align` (`start`, `center`, `end`, `baseline`, `stretch`) for how they line up across it. A `together` rule says `spread` fights a growing item (`grow` set to anything but `none`), which takes the room spread would share out (IR136).
- `spread` and `align` on `row`, and `align` on `stack`, `text` and `heading`, take a value per screen as a step is written per screen: `"align": "center lg:start"` is centred on a phone and at the start from `lg` up ([0102](decisions/0102-places-and-room-that-differ-by-width-and-side.md)). Only the values of the setting's own list (IR105).
- `card`, `stack`, `row` and `region` take `paddingstart` and `paddingend` for the room above only or below only, such as a card's head with more above than below: `"paddingstart": "5", "paddingend": "2"`.
- A wide part beside a narrow one is `columns` with `proportions`, and `split` for the screen size it starts at. The splits of a twelve column grid are there (`3:9`, `4:8`, `5:7`, `6:6`, `7:5`, `8:4`, `9:3`), and `3:4`, `4:3`, the halves, thirds and quarters. Those seven are true spans: a span holds the gaps inside it, so the first block of `8:4` is 8 of 12 columns wide at any gap, and with a gap by screen. Every other proportion, `2:1` among them, shares the width less the one gap, so its wide part is a third of a gap narrower than in `8:4`: at 952px with a 24px gap, `8:4` gives 627px and 301px, and `2:1` gives 619px and 309px. As on any twelve column grid, the eleven gaps need room, so a very large gap wants a wide box.
- There is no setting that changes the order of parts by screen, such as page numbers that come after "Page 2 of 5" on a phone. A screen reader and the Tab key follow the order written, so an order changed only to the eye would not meet WCAG 2.2 AA (1.3.2, 2.4.3). Write each order once and give each a `screens`, such as `"screens": "max-md"` and `"screens": "md"`: only one is there at any width, for everyone. A `row` with `narrow: "stack"` or `"wrap"` keeps the written order.
- `columns` with no `columns` setting fits as many as there is room for, each at least the container size `3xs` (or `xs` with `min: "wide"`). `row` puts its items side by side once its own box is 24rem wide (`sm`). A dialog is at most 32rem wide (`lg`).
- `masonry` packs blocks of different heights into columns. The blocks stay in the page's order for keyboard and screen reader users.

The numbers are in `packages/definition/src/responsive.ts`, and a test proves they match Tailwind's own.

## The contract

`calls.json` gives each backend call a frontend-chosen name:

```json
{ "plans.list": { "purpose": "...", "backend": { "method": "GET", "path": "/v2/pricing/plans" }, "returns": { "type": "array", "items": {} } } }
```

- `backend.json` is the backend's own description of its paths. It is not part of the product. The frontend's `returns` and `takes` must agree with it. A path with `"returns": {}` is known to exist and says nothing about its answer yet, so nothing is compared with it, and the check warns (IR675). A migration draft writes it so. Every call in `calls.json` says what it `returns`, or `{}` while that is not known (IR674).
- A call's `backend.path` may hold `{blanks}`, such as `/v2/team/members/{id}`. The generated client fills each from the field of the same name in what the call takes (so `takes` must have it as a required field, or the check says IR613), and does not send that field again. What is left goes in the query string for GET, HEAD and DELETE, and in the JSON body for the rest. A path starts with one `/` and has no backslash, space, `#` or `.` and `..` step (IR685). It is added to the client's `baseUrl`, or to the API's address, and the call is sent only under it.
- A call that writes may take files: see [sending files](#sending-files).
- A call that fails throws an `ApiError` from the generated client. It has `.status` (the HTTP status) and `.call` (the call's name).
- A success with no body, such as a 204, is an empty answer, `{}`. It is held to `returns` like any other, so give such a call `"returns": { "type": "object" }`.
- `changes` says the backend may tell that a reading call's data changed. `by` lists the fields of what it takes that pick out an entry, and `[]` means there is one entry. `version` names the field at the top of `returns` that holds the version of the data, a whole number that grows with every change (IR687, IR689): `"changes": { "by": ["teamId"], "version": "version" }`. A page that holds the version a signal is about does not ask again ([how](using-in-a-site.md#the-backend-contract-client)).
- `headers` names the headers a call sends. Each is filled from what the site gives when it makes the client, never typed into the definition: `{ "$secret": "cms.token", "prefix": "Bearer " }` for a token, `{ "$setting": "cms.locale" }` for anything anyone may see. A header typed in is refused (IR632).
- `fixed` names values a call always sends, such as a content type or an order: `"fixed": { "content_type": "post", "order": "-sys.createdAt" }`. A fixed value is plain, or a setting (`{ "$setting": "cms.space" }`). It may fill a `{blank}` in the path. A secret is never a fixed value, because it would go in the address or the body, and a field is either fixed or taken, not both (IR634).

### Other APIs

A call may go to an API that is not the app's own backend and has no backend description, such as a content service. Declare the API once in `contract/apis.json`, and name it in the call's `backend.api`:

```json
{ "cms": { "purpose": "The content service.", "base": { "$setting": "cms.url" }, "headers": { "Authorization": { "$secret": "cms.token", "prefix": "Bearer " } } } }
```

```json
{ "cms.posts": { "purpose": "The latest posts.", "backend": { "method": "GET", "path": "/spaces/{space}/entries", "api": "cms" }, "fixed": { "space": { "$setting": "cms.space" }, "content_type": "post" }, "returns": { "items": [{ "fields": { "title": "string" } }] } } }
```

- `base` is a setting: where the API is. The API's `headers` go with every call to it, and a call's own `headers` add to them.
- A call to another API is not compared with `contract/backend.json` (no IR601, IR602, IR603 or IR607). What it takes and gives is still checked against every page and action that uses it, and each answer is checked against `returns` when it arrives. A call to an API that is not declared, or an API whose `base` is not a setting, is refused (IR633).

### A call with no method and path

A method and a path say nothing about some calls. A GraphQL read and a GraphQL write are both a POST to one address. Such a call names its API and says whether it only reads:

```json
{ "shop.books": { "purpose": "The books on a shelf.", "backend": { "api": "shop", "reads": true }, "takes": { "shelf": "string" }, "returns": { "items": [{ "title": "string" }] } } }
```

- The site's [connector](using-in-a-site.md#your-own-way-of-calling-a-backend) for that API knows how to send it, by the call's name. The GraphQL document lives there, not in the definition.
- `reads` stands where `GET` stands for a call with a method. Only a call that reads may have `changes`, be named in an action's `invalidates`, or go to a `site-token` API. Say `false` for a call that changes something.
- `api` is always named. Declare a GraphQL backend of your own in `contract/apis.json` too.
- A call has a method and a path, or `reads`, never both (IR673).

### Maps

A map turns a call's answer (linked entries, a rich text document) into the shape a block draws. Declare it in `contract/maps.json`, with the call it is for and the shape it gives, and name it in a page's `data`:

```json
{ "posts.cards": { "purpose": "Turns posts into the cards a list draws.", "from": "cms.posts", "shape": [{ "title": "string" }] } }
```

A map that gives what a block such as `rich-text` draws can name the shape: `"shape": "rich-text"`. See [named shapes](#named-shapes).

```json
"data": { "posts": { "call": "cms.posts", "map": "posts.cards" } }
```

- The check reads the page's binds against the map's `shape`, not the call's `returns` (IR606 names the map). A map that is not declared, is for another call, or names a call that does not exist is refused (IR635).
- The map's code is the site's own. It is registered with the contract layer by name (`mappers` or `registerMap`), and what it gives is checked against `shape` before a block sees it.
- An owner's file lists the named actions and the shared state of one piece of the app (below). An action may be carried out by a call, may set shared state, or both. Each slice has a shape and a starting value.
- A definition that has not moved may still keep `contract/state.json` and `contract/actions.json`. They are read as one owner called `app`, and the check warns (IR625) until each slice and action is moved.

### Owners of state

Each piece of the app is an owner, and has one file, `state/<owner>.json`. The file name is the owner.

```json
{
  "purpose": "What this visitor has chosen so far.",
  "slices": { "session": { "purpose": "...", "shape": { "chosenPlan": "string" }, "initial": { "chosenPlan": "" }, "keep": "tab" } },
  "actions": { "session.choosePlan": { "purpose": "...", "takes": { "plan": "string" }, "sets": { "session.chosenPlan": "@args.plan" } } },
  "code": { "web": "session.ts" },
  "wait": 5000
}
```

- **Every name starts with the owner's name.** A slice is the owner (`cart`) or `<owner>.<name>` (`cart.draft`); an action is `<owner>.<name>` (`cart.add`). One name has one owner (IR614, IR626). Names are plain, with at most one dot in a slice name (IR612).
- **An action changes only its own owner's state** (IR620). When it has done its own `sets` and `call`, the layer runs each action in `runs`, activating that owner first if it is cold. `with` binds what the run action takes the way `sets` binds values (`args.<name>` or `result.<path>`). To affect another owner it runs that owner's action with `runs`: `"runs": [{ "action": "cart.empty", "with": {} }]`. A run action may not itself have `runs`, and an owner may not run its own actions (IR627).
- An action's `version` stands beside its `invalidates` and names the field at the top of its call's `returns` that holds the version its change made: a whole number, or a list of them when it changes several entries (IR688): `"team.add": { "call": "team.add", "invalidates": ["team.list"], "version": "version" }`. An action whose call writes needs it when `invalidates` names a call with `changes`, and takes none otherwise.
- `wait` (optional, 100 to 15000 milliseconds, default 5000) is the most a caller waits for the owner to activate (IR623). `code` (optional) is a module beside the file. It stands alone, so it imports nothing relative (IR631).
- **An owner never sets its own tier** (IR616). `state/tiers.json` lists the `always` owners, such as `{ "always": ["session"] }`; a page adds the page tier with `activates` on its card; everything else loads when asked for by name. Through the door only the maintainer's sign-in may change the tiers file (IR901).
- A page may list `"activates": [...]` and `"warms": [...]`. Each item is a name (a slice, a field of one, or an action), never an owner. A name nobody declares is refused (IR615). `activates` makes the owners active when the page is reached. `warms` only downloads their code at idle and runs nothing.
- A page may set `"frame": "plain"`. The drawn page then has no page padding, no least height and no surface fill, for a site that draws one page inside its own layout. The default, `"full"`, keeps all three. Any other value is refused when the definition is read. The padding is the brand's `--page-padding`, space step 5 unless a brand sets its own.
- A page may set `"backdrop": true` or `false`: whether it draws the brand's page backdrop, its glows and grain over the surface. Left out, a `full` page draws it and a `plain` page does not. So a `plain` page, such as a page for a missing address, can have its glows with no padding and no least height. A page that draws its frame or its backdrop also paints the document canvas behind it in its surface. Anything but `true` or `false` is refused when the definition is read.
- A page may also set `"budget": { "activates": 3 }`, the most owners that may be active right after entering it: the always owners plus those of its `activates`. Left out, it is `state.budget` in `inregister.json`, or 6. A page over its budget is refused (IR624). The check warns when a page shows or runs a name whose owner it does not activate (IR619), or warms what is already active or has no code (IR618).

### What an input must be

An owner names constraints, and an action says which of its inputs must meet them ([0125](decisions/0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)). The words are content.

```json
{
  "purpose": "Starting a free trial.",
  "constraints": {
    "signup.long-password": { "rule": "min-length", "length": 12 },
    "signup.same-password": { "rule": "matches", "field": "password" }
  },
  "actions": {
    "signup.start": {
      "purpose": "Starts a free trial with what was typed.",
      "call": "signup.start",
      "must": { "password": ["signup.long-password"], "again": ["signup.same-password"] }
    }
  }
}
```

A field is matched by its `name`, so the page says nothing new.

| Rule | Takes | Fits |
|---|---|---|
| `required` | nothing | text, number, yes or no, list |
| `min-length`, `max-length` | `length` | text, list |
| `digits`, `email`, `url` | nothing | text |
| `at-least`, `at-most` | `min`, `max` (a number, or a day as `"2026-03-09"`) | number, day |
| `matches` | `field`, another input of the same action | any |
| `not-below` | `field`, another input of the same action: a number, a day, a time or a moment that this one is no less than | text, number, day |
| `not-past` | nothing | day |
| `open-day` | `days`: a list of `{ "date", "to" }`, or `{ "call": "..." }`. If wanted, `from`: another input of the same action | day |
| `file-type` | `types`: media types, such as `"application/pdf"` or `"image/*"` | the files of a `file-field` |
| `file-size` | `bytes`: the most one file may be | the files of a `file-field` |

- The list is closed. There is no pattern and no formula, and a site adds no rule code.
- A constraint's name starts with its owner's name. A `must` anywhere may ask for it by name.
- The words are `constraint.<name>`, or else `constraint.<rule>`, in every language. `{length}`, `{min}` and `{max}` are filled for the reader's region, and a word with number forms picks by that number.
- The fields around the press and the action's args are judged together, before its call and its `sets`. One refusal and nothing is called or set. A field that is refused has the words and the focus, as the browser does for its own rules.
- A field's own `minlength`, `maxlength` and `digits` still work. Both are checked, and the check warns when they disagree (IR683).
- A `field-error` whose `for` is the field's shows the words in the brand's look, and no browser bubble says them again. It needs no `text` of its own: `{ "field-error": { "for": "email" } }`. The field is tied to it, has the focus and reads it. It is announced by itself only when the field already had the focus. Any words the page had there come back once the person changes something.
- These are not security. The backend checks again.

#### Days

`not-past` is today or later, on the person's own calendar, as the calendar block has it. `open-day` refuses a closed day. With `from`, no day between that input and this one may be closed.

```json
"constraints": {
  "booking.from-today": { "rule": "not-past" },
  "booking.open": { "rule": "open-day", "days": { "call": "booking.closed-days" } },
  "booking.holidays": { "rule": "open-day", "days": [{ "date": "2026-12-24", "to": "2026-12-26" }] }
}
```

- Days listed in state are dates only. A reason is words, so give each reason its own constraint and word.
- A call that lists the days must read, need no input and return a list of `{ "date", "to", "reason" }` (IR684). A day with a `reason` says it in place of the constraint's words. The days are read from the cache and never waited for: with no answer yet, nothing is refused.
- A page shows a constraint on `calendar`, `date-range` or `date-field` with `"min": "@constraint.booking.from-today.min"` or `"unavailable": "@constraint.booking.holidays.days"`. For days from a call, bind the page's data from the same call.

#### Files

A file rule goes on the `name` of a `file-field`: `"must": { "cv": ["apply.need-cv", "apply.pdf"] }`. To send the file, the action's call takes that name as a [`file`](#sending-files). `required` and the two lengths may stand beside it, and count the files.

A file's kind is the type the browser gives it, which it reads from the file's name. A file with no type is refused. This is for the person's sake only: **the backend must check the kind and the size again.**

A slice says it the same way, on its own fields: `"must": { "day": ["booking.from-today"] }`.

- The store judges every write. A write that does not fit keeps the old value and is reported, and an action sets all its values or none.
- A value read back from storage, another tab or the address that does not fit is left out, as one that does not fit the shape is. The slice then keeps what it has, which as it joins is its starting value.
- A field's starting value is always taken at run time, so clearing a slice, a sign-out above all, is never refused. A starting value that is not empty fits the rules (IR682). `matches` and `not-below` are not for a slice (IR681), since its two fields could never be changed one at a time.

A site that makes its own layer gives it `constraints: definition.contract.constraints`.

### Sending files

A call that writes may take a file, or a list of files ([0158](decisions/0158-a-call-may-send-files.md)):

```json
{ "jobs.apply": { "purpose": "Applies for a job.", "backend": { "method": "POST", "path": "/jobs/{job}/applications" }, "takes": { "job": "string", "note?": "string", "cv": "file", "more?": ["file"] }, "returns": { "id": "string" } } }
```

- Put a `file-field` with that `name` in the form. The file chosen goes with the call as the action is run. Nothing else is written on the page.
- It is sent as `multipart/form-data`: each field is a part, and each file is one. A connector gets the files in `files` and the form in `form`, and no `body`.
- `file` goes only at the top of what a writing call takes (IR690). A file is never kept in state, in storage or in the API cache. To show it later, have the backend store it and answer with its address.
- A site's own code may give a file too, such as one dropped on the page: `layer.run({ action, args: { cv: file } })`. The action's `must` judges it as it does a chosen one.
- For a call whose token the gateway adds, see [files through the gateway](sign-in.md#files-through-the-gateway).
- The backend checks the kind and the size again, looks at what is in the file, and never uses the name it came with as a path.

### Keeping fields in the page's address

A filtered view can be bookmarked, shared and reopened: a slice names the fields kept in the address, and a page names the slices ([0073](decisions/0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md)).

```json
"slices": {
  "list.filters": {
    "purpose": "What the book list is narrowed by.",
    "shape": { "query": "string", "authors": ["string"], "from": "string", "signed": "boolean", "available": "boolean" },
    "initial": { "query": "", "authors": [], "from": "", "signed": false, "available": true },
    "address": { "query": "q", "authors": "author", "from": "from", "signed": "signed", "available": { "name": "available", "yes": "1", "no": "0" } }
  }
}
```

```json
{ "name": "list-page", "level": "page", "address": ["list.filters"] }
```

That page's address then reads and writes like `/list?q=sea&author=austen,eliot&from=1850&signed=1&available=0`.

- A field not listed is never in the address. A field at its `initial` value is left out, and a name that is missing means `initial`.
- A field may be words, a number, a whole number, yes or no, one of a fixed set, or a list of words or of a fixed set. Keep a number a person types as words, so it is written back as typed.
- `yes` and `no` are `1` and `0` when left out. A list is written with commas, a comma inside an item as `\,`, and blanks and repeats are dropped.
- A value that does not fit its shape is the starting value, with no error. Names the slices do not own are left as they are.
- A change replaces the history entry. Back, Forward, a reload and a change of page read the address. A page lists the slice, so its owner is active before the page is first drawn.
- `keep` still works for the slice's other fields; a field in the address is never taken from storage. `shareAcrossTabs` with `address` is refused.
- A visitor's value, a password, token, secret or one-time code, what owner code holds, and a value the definition takes from a call's answer never go in an address, by any route (IR661). A public answer a person picks from a control may. The [record](decisions/0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md#never-in-the-address) says what is and is not followed.

On the web the contract layer does it all from the plan: give `createContractLayer` the definition's `plan`, and let `ir-page` draw (or call `layer.enter(page)` before drawing). A site that changes the query of the page it is on calls `layer.addressChanged()`, and one that writes its own names keeps the others. A server draws the same page with `renderPageToHtml({ ..., address: '?q=sea' })`, or reads the state itself with `stateForAddress`.

### What an action sets

An action says which shared state it changes with `sets`, a map from a state path to a value:

```json
"session.choosePlan": {
  "purpose": "Remembers which plan was chosen.",
  "takes": { "plan": "string" },
  "sets": { "session.chosenPlan": "@args.plan" }
}
```

- The path starts with the name of a piece of shared state and must exist in its shape.
- A value is a literal, `"@args.<name>"` (something in the action's `takes`), or `"@result.<path>"` (something in what the action's `call` returns, so the action needs a `call`). The `@` shorthand reads here as it does on a page, and so does the long form, `{ "$bind": "args.<name>" }`. `bun run format definition` writes the short one. Text that starts with `@` is written `"\\@"`, as on a page. `with` in `runs` reads its values the same way.
- The value's shape must fit the state it is put in.
- With a `call`, the state is set only after the call has worked.
- A bind inside `sets` cannot use `via`.
- A list of groups with a `key` may be edited instead, with `{ "$put": fields }`, `{ "$change": fields }` or `{ "$drop": key }`.
- An action with a `call` may also edit lists in `before`, as the call is sent, and in `failed`, when it does not work, such as a note that says it is saving and then that it could not. Both read `args.` only ([0211](decisions/0211-more-named-operations-and-page-state.md)).

No target writes code for any one action. Each carries out `call` and `sets` as written here.

## Schemas

Shapes use a small subset of JSON Schema: `type`, `enum`, `properties`, `required`, `items`. In the shorthand a shape may also be a [named shape](#named-shapes), such as `"rich-text"`. `packages/definition/src/schema.ts` has `validate`, `provides` (does this shape satisfy that one) and `schemaAt` (follow a path into a shape).

### Formats

A string setting on a card may also have `format`. It says the text must name something real in the definition.

| Format | The value must be | Used by | If it is not |
|---|---|---|---|
| `"route"` | The `route` of a page in `pages/` | `link`, for its `to` | IR114 |
| `"brand"` | One of the `brands` in `inregister.json` | `brand-section`, for its `brand` | IR115 |
| `"field"` | The `field` setting of a field placed in the same card | `field-label`, `field-hint` and `field-error`, for their `for` | IR117 |
| `"path"` | A path on this site: one `/` first, not `//`, and no scheme, backslash, space or control character | `pagination-pages`, for its `to` | IR137 |
| `"columns"` | A number of columns from 1 to 6 that may change at Tailwind's breakpoints, written the Tailwind way: `"1 md:2 xl:3"` | `masonry` and `columns`, for their `columns` | IR122 |
| `"column-steps"` | Words, separated by spaces, each a step of the column scale (`"narrow wide wide regular"`), `fit` or `rest`, never a number | `table`, for its `widths` | IR176 |
| `"changing"` | Nothing typed in: a bind to a `@local` or `@state` value that the card or page sets, or to `@props`, and then whoever gives that setting is held to the same | `day-grid`, for its `month` | IR181 |

```json
"to": { "type": "string", "format": "route" }
```

So a link cannot point at a page that does not exist, and when a page's route changes the check names every link that still uses the old one.

- For `"field"`, a bound value is checked too: it must bind to the same path as the field's own `field` setting.
- The check enforces a format. `validate` does not look at it.
- Only a value typed into a node is checked. A value that arrives through a `$bind` is not known until the page is drawn, so it is not checked.
- A format the check does not know, or a format on a setting that is not a string, is IR116.

### Settings and text slots of a coded block

A coded block takes each setting and each text slot as an attribute of its element. So on a coded block each name is one lower-case word, such as `newwindowlabel`. A yes or no setting is written as `true` or `false`.

### Fields, labels, hints and errors

A field is a block whose card has a setting called `field`. It is the field's name on the page.

```json
{ "use": "field-label", "props": { "for": "notes" }, "text": { "text": { "$word": "form.notes" } } },
{ "use": "text-area", "props": { "field": "notes", "name": "notes" } },
{ "use": "field-hint", "props": { "for": "notes" }, "text": { "text": { "$word": "form.notes.hint" } } }
```

- A field with no label of its own must have a `field-label` pointing at it in the same card (IR118). `text-field`, `checkbox`, `radio` and `switch` carry their own required label, so they need none.
- A button or a menu given a `field` takes its name from a `field-label` and then its own words, so it needs one (IR118).
- A `field-hint` and a `field-error` are read out with the field. A field with a `field-error` is marked as not valid.
- The choices of a `select` or a `suggestions` list are `option` blocks in its `options` slot, so their words arrive through a text slot like every other word.

### Headings

`heading` has a `rank` of 1, 2, 3 or 4. Rank 1 is the page's own title, and every page has exactly one. A composite that can be the top of a page, such as `pricing-table`, takes a `rank` setting for its heading, and the page passes 1.

### Forms

A `form` raises `submit`, and a node ties that to a named action the way `press` is tied on a button. A `button` with `"submits": true` sends the form it sits in, and then pressing Enter in a field sends it too. An action carried out by a call is given the values of the fields inside the form.

### Blocks with more than one slot

`term-list` has two slots, `names` and `values`. The first block in one goes with the first block in the other. With `nameplace: "above"` each name sits over its value at every width, for a card on a narrow screen; `beside` is the default. It is read as names and values either way.

## Generated files

`bun run generate` writes `generated/`, which is not committed:

| Path | For |
|---|---|
| `web/brands.css` | One stylesheet holding every brand, switched by `data-brand` |
| `web/definition.json` | Everything the web target needs to draw pages. What a card says for people and tools, such as its `purpose`, is in the shared list and not here ([0143](decisions/0143-a-page-gets-what-it-draws-from.md)) |
| `web/words.<language>.json` | Words for the web |
| `web/words.ts` | A typed `word(key, values)`, `setLanguage()`, and the `WordKey` and `Language` types, for an app that draws its own screens while it moves over. Blocks never use it |
| `tokens/tokens.json` | Every setting's final value, per brand |
| `registry/shared-list.json` | The shared list on its own, for looking things up. See below |
| `web/registered.ts` | The web target's list of registrations: `registerOwnBlocks()`, with one `register` call for each coded card |
| `web/plan.json` | What each owner of state provides, which slices it holds, whether it has code, and how long to wait for it. The loader reads it |
| `web/owners.ts` | Where each owner's code is served from (`chunks`), to warm it and to load it |
| `web/owners/<name>.js` | The code of an owner of state that has some, loaded when the owner activates |
| `web/jsx.d.ts` | Types so every coded block's element, `<ir-button>` and the rest, type-checks in a React app |
| `web/assets/files/` | The picture and font files the registry holds, named by their hash, so a site that serves a folder as it stands serves them at the same address |
| `web/release.ts` | Only when the definition is built on a released library: the release's core, re-exported from inside the output folder, so the definition's own code can import it from here. The core only, so a site's own block loads no atom it does not use |
| `web/sources.css` | Tells Tailwind to read the class names in web code kept in a `registerFrom` folder |
| `registry/card.schema.json` | A JSON Schema for a card in the shorthand, for editors |
| `swift/`, `maui/`, `laravel/` | Brand settings and words in each platform's form (Laravel: words and scales only). Swift and MAUI carry a brand's [dark side](brands.md#the-dark-side-outside-the-web) and its [more contrast sides](brands.md#more-contrast-outside-the-web). Words with number forms are listed in `PHONES-NOTE.txt` and left out |
| `wordpress/` | Only when `targets` names `wordpress`: a block type and a form for each composition an editor can use, and each brand as `theme.json` data ([guide](wordpress.md)) |
| `contract/names.ts`, `client.ts` | Typed names (with `HelperName`), and a plain client with `ApiError` |
| `contract/rtk.ts` | The same contract on Redux Toolkit. Written only when `inregister.json` has `"rtk": true`, because it needs `@reduxjs/toolkit` |

### The shared list file

`registry/shared-list.json` is an object:

```json
{
  "targets": ["web"],
  "entries": [
    {
      "name": "dialog",
      "aliases": ["modal", "modal-dialog", "popup"],
      "level": "block",
      "purpose": "A window over the page that must be dealt with before going on.",
      "kind": "composition",
      "targets": ["web"],
      "text": ["title", "closelabel"],
      "props": ["width", "size"],
      "slots": ["body", "footer"],
      "events": []
    }
  ],
  "leftOut": [{ "name": "hover-card", "aliases": ["hovercard", "preview-card", "hover-popover"], "reason": "...", "instead": "...", "use": ["popover"] }]
}
```

On an entry, `targets` is the list of targets that can draw it.

`bun run find <words>` searches this file by name, alias and purpose. It prints the name, level, purpose, kind and targets of what it finds. Add `--json` for the same answer as data. It also answers for a left-out name.
