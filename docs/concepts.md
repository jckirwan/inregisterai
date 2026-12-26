# Concepts

Each section here is short. Each ends with where to read more.

## The definition

The definition is the design system, written down once as plain files in a folder (`definition/` in the sample). It holds the blocks, the brands, the words, the pages, and the contract with a backend. Nothing in it is code for one platform. Everything else in this repository reads it.

Because it is plain files, an AI tool can read it, a person can review a change to it in a pull request, and a rule can check it.

More: [the definition format](definition-format.md).

## Levels

Every entry on the shared list has a level, from smallest to largest:

| Level | What it is | Example |
|---|---|---|
| `atom` | One thing, built on one browser element | `button`, `heading`, `text-field` |
| `block` | Atoms and other blocks working together, from a few to a whole part of a screen or the frame a page sits in. A composition: no code of its own | `dialog`, `tabs`, `plan-card`, `navbar`, `pricing-table`, `page-shell` |
| `page` | A whole screen at an address | `pricing-page` |

A block may use atoms and other blocks, and a page may use atoms and blocks. Nothing may use a page (IR103), a block may not hold itself, straight or through others (IR178), and an atom is never built out of other entries (IR104). The levels were five until [0066](decisions/0066-atoms-blocks-and-pages.md); `molecule`, `organism` and `template` are read as `block` for one release, with a warning (IR177).

More: [blocks](reference/blocks.md), [compositions and pages](reference/compositions.md).

## Blocks, compositions and pages

An entry has a `kind`:

- A **block** is `coded`. It is a small piece of code that draws one thing on a target. On the web it is a custom element such as `<ir-button>`. Its card says what settings, words, slots and events it has.
- A **composition** is described as data: a list of placed blocks, with no code of its own. `pricing-table` is a composition made of `card`, `stack`, `heading` and a `plan-card` per plan.
- A **page** is a composition with a route, the content it reads, and the backend data it needs. It is always data.

A composition can be drawn on any target that can draw everything it uses. That is why compositions need no code, and why a new page is one JSON file.

More: [the blocks guide](blocks-guide.md), [how it works](how-it-works.md).

## Brands and brand settings

A brand is one file of settings, such as `definition/brands/a.css`. Under every brand is the base, the same settings and limits for all, which the product ships with one neutral brand to start from. A setting has a name and a value: `--button-surface: var(--palette-blue);`. A block never holds a colour, a size or a timing. It asks for a setting by name, and the brand decides what it is.

Every brand must set the same list. Names that start with `--palette-` are a brand's own raw values and may differ. Switching brand sets one attribute, `data-brand`, and every block takes its new look with no code run. Two brands can be on one screen at once.

Motion is a setting too, so a brand can make its motion snappier or calmer, or switch it off.

More: [brands](brands.md), [brand settings](reference/brand-settings.md).

## Readability floors

A floor is a limit no brand may break: this text must be readable on that surface. Text needs a contrast of 4.5, and edges, rings and fills need 3. The check measures every brand against every floor and refuses a brand that goes under.

More: [brands](brands.md#the-readability-floors), [accessibility](accessibility.md).

## Words and languages

No block and no page holds any words. Every piece of text comes from a words file (`words/<language>.json`) or from page content, by key. A word may have number forms ("one person", "3 people"), and the browser's own plural rules pick the form. A value inside a word is written by a formatter for the reader's language and region, as in `{ "#rank.of": { "rank": "@entry.place as ordinal", "count": "@entries.length as number" } }` for "3rd highest of 12": the blank named `count` picks the form, by the ordinal rules when it is a place ([0067](decisions/0067-formatters-by-name-in-the-content-layer.md), [formatters](reference/formatters.md)).

Every language must have every key. A word that exists in English but not in Spanish is refused (IR210). An AI tool that types a sentence straight into a page is refused too (IR201).

More: [the definition format](definition-format.md#words).

## The backend contract

Screens never call a backend directly. The contract file lists each backend call under a name the frontend chose (`plans.list`), the named actions a screen can ask for (`plans.choose`), and the shared state. A generator writes a typed client from it.

The check compares the contract with the backend's own description. If the backend renames a field a page uses, the check names the page that will break.

More: [the definition format](definition-format.md#the-contract), [using it in a site](using-in-a-site.md#the-backend-contract-client).

## The shared list and `find`

Every block, composition and page is on one shared list. Each entry has a card: a name, a level, a one-sentence purpose, and other names people use (`modal` for `dialog`).

`bun run find` searches the list by name, other name and purpose, and says which targets can draw each answer. An AI tool should search before it builds anything, because the thing may exist already.

More: [getting started](getting-started.md#3-ask-the-shared-list), [AI tools](ai-tools.md).

## Things left out on purpose

Some things are not on the list, and each has a written reason. There is no hover card: content that shows only while the pointer rests on something cannot be reached by keyboard or touch. A page that asks for one is refused (IR120) and told what to use. A company may still register its own block under that name.

More: [left out on purpose](reference/left-out.md).

## The check

The check reads the whole definition and returns problems. A problem has a code (`IR101`), a place, a plain sentence about what is wrong, and a sentence about what to do instead. The codes are grouped by the first digit: 1 shared list and structure, 2 text and words, 3 binding, 4 duplicates, 5 brands, 6 contract, 7 the registry.

It catches an invented block, typed-in words, a brand with unreadable text, a link to a page that does not exist, a page rebuilt from small blocks when a composition already exists, and a backend field renamed under a page. Run it with `bun run check`. It exits 1 when any error is found.

More: [troubleshooting](troubleshooting.md), [the mistakes it was built to catch](../examples/mistakes/README.md).

## The registry

The registry is the one door a change goes through. A change is checked before anything is written. If it would add a problem it is refused, nothing is written, and the answer says what is wrong. If it passes, the files are written, the registry's version goes up by one, and everyone who subscribed is told.

The registry runs as a service. AI tools reach it over MCP with three tools: `find`, `get` and `register`.

More: [the registry service](registry.md), [AI tools](ai-tools.md).

## Publish and subscribe

Everything the service serves is a piece of state with a key: the `stylesheet`, the `brands`, the `definition`, and each page in each language as `page:<name>:<language>`. A subscriber opens a WebSocket at `/live` and names the keys it wants. It is sent each value at once, and again every time a change alters it. Only keys whose value changed are sent.

A site follows its registry with `followDefinition`: it draws first from what it was built with, then fetches only what changed, as each accepted change lands.

More: [the registry service](registry.md#the-live-socket), [using it in a site](using-in-a-site.md#following-a-registry-live), [architecture](architecture.md).
