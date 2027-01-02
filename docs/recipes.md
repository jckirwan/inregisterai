# Recipes

A recipe is something ready that a site takes and owns. It has three meanings:

| A recipe may be | What the site does with it |
|---|---|
| A composition, such as a dialog, tabs or a menu | Registers its card |
| A variant set: named looks for one atom ([Variants](variants.md)) | Registers its card |
| Code: a connector for its API tool, or its sign-in ([API and sign-in recipes](#api-and-sign-in-recipes)) | Copies the files into its own code. Nothing is registered |

The product ships only atoms and behaviours ([0062](decisions/0062-the-product-ships-atoms-and-recipes.md)), so every composition built from them is a recipe. Code recipes are from [0096](decisions/0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md).

## What a recipe holds

Each lives in `recipes/<name>/`:

| File | What it is |
|---|---|
| `blocks/<name>.json` | The composition card. Register this one. |
| `recipe.json` | The library components it matches ([a match](#a-match)), how close it measured, and notes. `uses` lists each card of another recipe that it is made with. |
| `shots/` | Two small pictures for each measured match: the library's own on the left, InRegisterAi's on the right. |

`recipe.json` says `parity` as the worst figures over its measured matches: `visual` is the share of what either picture draws at 1280 wide that the other draws otherwise, in percent (lower is closer), and `behaviourDiffs` is the number of keyboard and ARIA differences over one walk of keys. Each match also carries its own figures and the settings it maps, and `visualOpen`, the same figure with the overlay open, where the component opens. A match or a recipe with `parity: null` has nothing measured, and its `reason` says why: no page compares it yet, or the libraries have no such component. A recipe with no matches has no library component to measure against.

`bun run parity` measures the figures again, and CI fails when one is not what a recipe says ([0166](decisions/0166-parity-is-measured-in-the-repository.md)). Each library has one brand, in `tools/parity/brands.ts`, made from its default light theme. The figures move with the brand, so read them beside the readability floors a brand keeps: a pale border the library draws may be drawn darker here. Words one pixel to the side count as different, so a high figure can look very close. Each page is looked at until two looks in a row are the same to the pixel, so a figure does not change by chance. One that never is stops the run, and is named. The two pictures show it.

## A match

A match in `matches` says which component of which library the recipe stands in for. The library may be any ([0285](decisions/0285-what-a-library-is-comes-from-the-recipes.md)): `migrate` and `migrate swap` look for what the match names.

```json
{
  "library": "acme",
  "libraryName": "Acme UI",
  "component": "Dialog",
  "importFrom": "@acme/ui",
  "props": { "open": "the overlay stack", "size=small": "width: small", "Dialog.Title.level": "titlesize" },
  "events": { "onClose": "none needed" },
  "other": { "the grey line under the title": "gap" },
  "parity": null,
  "reason": "No page compares it."
}
```

| Key | What it says |
|---|---|
| `library` | What the recipes call the library |
| `libraryName` | Its name as a person reads it. Left out, `library` is shown |
| `component` | One component, by the library's own name. It may be a member, such as `Accordion.Root` |
| `importFrom` | The package, or a path inside it. `@acme/ui` also finds a `Dialog` from its own file, such as `@acme/ui/es/dialog`. The same name from another path, such as `@acme/ui/icons`, is only a to-do item, so write a match for that path. For `shadcn` it is the file, `@/components/ui/<file>`. No other library may name a file of the site |
| `tag` | In place of `importFrom`: the element in a template, such as `x-button`. It has a hyphen or a colon in it |
| `props`, `events` | What each becomes. A key is one prop (`size`), a prop with a value (`size=small`), or the same of a part (`DialogContent.size`, `Tabs.List.variant=plain`) |
| `other` | What is no single prop: something the library draws, or markup put inside. Any words may be the key |
| `swap` | [The swap rule](#the-swap-rule) |

Two libraries may share one package. The package and the component together pick the match. A recipe with a `tag` is for Blade, HTML, Vue and Svelte files. It only makes a to-do item, so a `swap` beside it is never used.

A folder given with `--recipes` holds `<name>/recipe.json`, or `<library>/<name>/recipe.json`. The card may be any file in the recipe's `blocks/`: the one named after the folder is taken first, then the one named after the recipe. A registry reads only `<name>/`, with the card named after the folder.

Check a folder before you use it:

```sh
bun packages/migrate/src/cli.ts recipes recipes --library definition
npx @inregisterai/migrate recipes <folder> --library <release folder>
```

It lists each match the tool would ignore, each swap rule it would drop, and each key that is not one prop, with why. With `--library` it also says where a rule writes a tag, an attribute or a value that no block has. It ends with 1 when it finds any. Every recipe in this repository passes it, and a test holds that.

## API and sign-in recipes

These draw nothing. An API recipe (`"kind": "api"`, folder `recipes/api-<name>/`) registers a site's own tool into the contract as a connector. A sign-in recipe (`"kind": "sign-in"`, folder `recipes/sign-in-<name>/`) is code for the site's server. The registry reads both as text. It never runs, imports or registers them.

| File | What it is |
|---|---|
| `recipe.json` | `name`, `kind`, `purpose`, `matches` (each `library` and `importFrom`), `parity: null`, `reason`, `files` and `notes`. No other field. |
| `README.md` | Under 80 lines: what it is, how to add it, and how to move over. |
| The files in `files` | The code the site puts in its own project. |

A path in `files` is relative and goes only downwards. No `..`, no absolute path, no backslash, no link and no test file. A file may be at most 64 KB, and a recipe names at most 12. A recipe that breaks any of this is not offered, and a test over every recipe folder says why.

`find` lists them by name, by library (such as `GraphQL` or `Redux`) and by plain need (such as "sign in with Microsoft" or "SAML"). It lists them apart from blocks, with their kind. The plain-need words come from `purpose`, so name the providers there. `get` gives the purpose, the README, each file with a suggested place in the site, and for an API recipe the `createClient` call. `register` refuses one sent as a card.

### The API and sign-in recipes

| Recipe | `kind` | For |
|---|---|---|
| `api-axios` | `api` | The site's own axios instance |
| `api-query-functions` | `api` | The functions written for TanStack Query or SWR, or around a content service's own kit, such as Contentful |
| `api-redux` | `api` | The API functions of a plain Redux site |
| `api-rtk-query` | `api` | RTK Query endpoints |
| `api-graphql` | `api` | A GraphQL server over plain `fetch`, and subscriptions with `graphql-ws` |
| `api-apollo` | `api` | The site's Apollo Client, and its subscriptions |
| `api-laravel` | `api` | A Laravel backend |
| `api-vue` | `api` | A Vue 3 site, with Pinia or ofetch |
| `api-wordpress` | `api` | WordPress's REST API |
| `sign-in-oidc` | `sign-in` | OpenID Connect: Microsoft 365, Google, Okta, Auth0, Keycloak |
| `sign-in-saml` | `sign-in` | SAML 2.0, such as Shibboleth |

One shared test proves each API recipe. The two sign-in recipes are tested against stand-in providers, not real ones ([sign-in](sign-in.md#sign-in-recipes)). How a connector registers is in [using it in a site](using-in-a-site.md#your-own-way-of-calling-a-backend) and record [0096](decisions/0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md).

## The swap rule

A match may carry a `swap` rule, which `migrate` and `migrate swap` read to rewrite a use of the library component as the atom ([migrating](migrating.md#swap-a-library-component-for-its-atom)). It works the same for any library. Every name in a rule is plain. A rule with anything else in it is ignored, and [`migrate recipes`](#a-match) says which key. A prop that is not listed means the use is left alone. A part or component may be a member, such as `Tabs.List`, in `parts`, `only`, `unwrap` and `labelledBy`. A rule never writes `style`, a class or raw markup, and it writes an event only with `handler`.

Keys of a rule:

| Key | What it says |
|---|---|
| `tag` | The element written |
| `text` | The attribute a plain text child, or one `{expression}` child, becomes |
| `attributes` | Each prop that maps (see below) |
| `set` | Attributes written on every use |
| `keep` | The children stay and only the element is renamed |
| `leave` | No atom stands in, and the reason the use stays |
| `choose` | Picks a rule by the value of one prop: `prop`, `values`, `whenAbsent` |
| `parts` | A rule for each part of a component made of parts. The whole tree maps, or none of it does |
| `only` | The children must be exactly these parts, in this order |
| `lift` | A part whose words and props move to the element around it |
| `optional` | A part in `only` that may be left out |
| `requires` | Attributes the atom draws nothing without |
| `fill` | Attributes written as `""` when nothing else writes them |
| `labelledBy` | A sibling, such as a `Label`, whose words become an attribute |
| `needs` | A prop the use must write with this value, and why it stays without it |
| `inherits` | The library's component takes the colour around it, so it moves only when that is safe |
| `group` | The components it must stand in, at any depth, as a radio reads its group: `["Radio.Group"]`. With none of them around it in its file it stays, and says so |
| `outsideLists` | Moves only where its file shows it stands in no list |
| `notHeading` | A part that moves only when the site's file draws it as no heading |
| `unwrap` | Wrappers with no props that are taken off |

Keys of one entry in `attributes`:

| Key | What it says |
|---|---|
| `to` | The attribute written |
| `values` | Each library value and the atom's |
| `flag` | An on or off prop, written as `"true"` or `"false"` |
| `variant` | The value names a variant of the recipe's card. Its settings are written as attributes |
| `scale` | `"spacing"`: the brand's space step of that size, from the spacing of the site's own MUI theme. No other library's theme is read |
| `whenAbsent` | What to write when the prop is left out |
| `ownDefault` | A site whose copy gives the prop its own default is left alone |
| `drop` | The prop goes and nothing is written: `"any"`, or a list of values |
| `copy` | A string is copied |
| `number` | A number is written |
| `also` | Attributes written together with this one |
| `nothing` | Values that are accepted and write nothing |
| `state` | A value held in `useState`, given with the handler that sets it |
| `handler` | How an event handler moves: `input`, `value`, `second` or `press` |
| `child` | The prop's words become an element inside |

## Using one

A site registers a recipe in one of three ways:

- **From a folder.** Name the recipe's `blocks` folder in `registerFrom` in `inregister.json`, such as `"../recipes/dialog/blocks"`. A release carries the same folders under `recipes/`, without pictures or tests.
- **Through MCP.** `find` lists recipes beside blocks, saying whether this registry has each. `get` on a recipe's name gives what it matches, how close it is and its card. To register it, give `register` the name, not the card: `{ "recipes": ["dialog", { "name": "segmented", "as": "view-switch" }] }`. The registry adds the card and the cards it is made with, holds them to the same check as any card, and answers with what each one takes. A card the registry already has under a needed name is left as it is, and the answer says so. It never writes over a card: a taken name is refused, so send the card in `cards` to replace it.
- **By hand.** Copy the card into `compositions/`.

A recipe is the site's once registered. The product does not lock it, so a site may change it, and the check holds it to the same rules as any of its own compositions. A recipe is made only of atoms and behaviours the product ships, and of other recipes, so it needs no code.

Some recipes are made with another recipe: `date-range` holds the `calendar`. Registering it by name adds them. Sending cards by hand, send them all in one `register`. A card that uses a recipe this registry does not hold is refused (IR101), and the fix names the recipe to `get`. Some recipes need more than cards, and `get` then gives the wiring around them too: state, calls, words and a page. `paged-list` is one ([guide](paged-lists.md)).

## Adding or changing one

1. Write the composition card in `recipes/<name>/blocks/<name>.json` and run `bun run format definition` after registering it in the sample.
2. Write `recipe.json`. For a match to measure, add a page to `tools/parity/pairs.ts` and the library's side to `tools/parity/reference/`, and name the page in the match. `bun run parity --only <page>` measures it, and `--serve` opens both sides to look at. The figures to commit are CI's: take the artifact "parity" of the pull request's run, and `bun run parity --from <folder>` writes them and the pictures. For a match with nothing to measure, write `parity: null` and a `reason`.
   Name each card of another recipe it holds in `uses`. A test sends every recipe to an empty registry as `get` gives it, and fails if one is left out.
3. Name the two pictures of each measured match in `screenshots`. The same command writes them.
4. If the sample site uses it, name its folder in `definition/inregister.json`. Recipes are not shown on the public site; MCP and this folder are where they are found.
5. `bun packages/migrate/src/cli.ts recipes recipes --library definition`, `bun run check`, `bun test packages/service` and `bun run live-site`.

## An atom that became a recipe

An atom moves to a recipe only when other atoms, behaviours, variants and brand settings draw the same thing, and no pair measured against shadcn/ui or MUI gets worse ([#286](https://github.com/jckirwan/inregisterai/issues/286)).

- **`hidden-text`** is now the text atom with `unseen` set. The product's own recipes use `text` with `unseen` directly. The `hidden-text` recipe keeps the old name for a page that used it. Since [0066](decisions/0066-atoms-blocks-and-pages.md) a block may hold another block, so a composition of your own may use either.

- **`close-button`** is now the button atom with `iconframe: square` and the `close` icon ([#291](https://github.com/jckirwan/inregisterai/issues/291)). With the `text` emphasis it is the bare symbol, washed under a pointer by the brand's `--symbol-hover-wash`. It no longer closes the `<dialog>` round it by itself, because an atom never reads where it is ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). The composition says what a press does: the dialog and the drawer say `{ "close": "window" }`, the toast raises `dismiss`, and the lightbox closes its view. A page of your own that used `close-button` keeps its look through the recipe, and says what closes in `on press` the same way.
- **`icon-button`** is now the button atom with `iconframe: padded`, and `move` (`up` or `down`) for the reorder behaviour's buttons ([#291](https://github.com/jckirwan/inregisterai/issues/291)). The `icon-button` recipe keeps the old name.

The audit found no other atom that can move today. The badge, the skip link, the status dot and the toggle button each wait for something `button`, `tag`, `link` or `icon` cannot do yet; the issue lists what.
