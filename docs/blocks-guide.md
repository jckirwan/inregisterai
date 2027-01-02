# Blocks guide

There are three ways to add to the shared list, from the least to the most work:

| You want | Write | Needs code? |
|---|---|---|
| A new page, or a section made of blocks that exist | A page or a **composition**: one JSON file | No |
| A new control or drawing the product does not have | A **coded atom**: a card and a web element | Yes |
| An atom from outside the product, like a company's own | A coded atom in your own folder, named in `registerFrom` | Yes |

Always ask the list first: `bun run find <words>`. What you want may exist, and [How do I](how-do-i.md) lists things that are there under another name. The rules for every block are further down.

## A composition or a page

Put a file in `definition/compositions/` or `definition/pages/`. A composition's card has a name, a level, a purpose, the settings and words it takes, and a `composition`: a list of placed blocks.

A composition made of the product's atoms and behaviours, such as `popover`, is a recipe, not a block the product ships ([0062](decisions/0062-the-product-ships-atoms-and-recipes.md), [recipes](recipes.md)): its card is in `recipes/<name>/blocks/`, and a site registers it from there. The sample's own compositions are in `definition/compositions/`.

```json
{
  "name": "plan-card",
  "level": "block",
  "kind": "composition",
  "purpose": "Shows one plan and lets the person choose it.",
  "props": { "plan": { "id": "string", "name": "string", "features": ["string"] }, "picked?": "boolean" },
  "text": { "chooseLabel": { "shape": "plain", "required": true, "purpose": "What the choose button says." } },
  "composition": [
    { "card": { "emphasis": "plain", "children": [
      { "heading": { "rank": 4, "text": "@props.plan.name" } },
      { "button": { "size": "small", "label": "@text.chooseLabel", "on press": { "session.choosePlan": { "plan": "@props.plan.id" } } } }
    ] } }
  ]
}
```

A page also has a `route`, the `content` it reads (a key and a shape), and the `data` it needs (each item names a call). See [the definition format](definition-format.md#cards) and [nodes](definition-format.md#nodes) for every field, and the files in `definition/pages/` for worked examples.

Remember:

- A composition may only use blocks at a lower level (IR103).
- No literal words. Words are `#key` (a shared word) or `@content.x` (page content). IR201 refuses a typed-in sentence.
- Only a page reads shared state. A composition takes what it needs as a prop (IR303).
- If part of what you wrote arranges blocks the way an existing composition does, the check refuses it and names that composition (IR401 to IR403). Use the existing one.

A list of thousands of rows says `window` beside `each` and `key`, and only the rows near what is seen are on the page ([0213](decisions/0213-long-rows-mount-only-what-is-near.md)). It works for rows in a `list`, options in a list box or combobox, and the rows of a `table` (the repeated block fills the whole row). `current` names the chosen key or keys, and `words` what typing looks for. `data-tree` has a `window` setting. Find in page reaches only the rows on the page, so filter the data with a helper.

```json
{ "option": { "each": "@data.cities as city", "key": "@city.id", "window": { "current": "@local.city", "words": "@city.name" }, "value": "@city.id" } }
```

An AI tool can do all of this through the registry's `register` tool with `cards` and `edits`: see [AI tools](ai-tools.md). Nothing else needs to change. The page is on the list, drawn by every demo, and served at `/pages/<name>`.

## Pictures and small parts

Compose these from atoms. None needs a block of its own.

| What | How |
|---|---|
| A badge on the corner of a photo | `layer` with `hug` and `inset`: the `image` in `fill`, a `badge` in `top-start` |
| A title and small words on a photo: a hero image, a blog lead, a picture card | `layer`: the `image` in `fill`, and over it a `stack` with `wash: scrim`, `push: last-down` and `padding`, holding a stack of the words. See [words over a picture](brands.md#words-over-a-picture) |
| A status dot on an avatar, an edit button on a cover photo | `layer` again: `bottom-end`, with `overhang` to sit on the corner itself |
| Avatars or small pictures partly over each other | `row` with `overlap`, a space step. Give each an `outline` or `ring`, and put nothing a person presses in it |
| A swatch of a colour that comes from data | An `image` with `picture` bound to the data (`src` a small picture of the colour on your site, `alt` its name), `round: full`, `width: icon`. To pick colours to filter by, put it in a `row` beside a `checkbox` or `toggle-button` whose label is the colour's name. A setting never takes a colour ([0024](decisions/0024-per-use-looks-are-named-steps.md)); a step of the data palette is a `fill` |
| A flag, or a logo in its own colours, where an icon would go | A registered `image` at `width: icon` |

## A coded atom

Only atoms are coded ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). A coded atom is a card plus the code that draws it on a target. Keep the code in a folder of its own, named for the atom, so it never sits beside a file with the same name (the card), which a bundler could pick instead of the code:

```text
registered/
  wordmark.json    the card
  wordmark/
    web.ts         the web code
```

Both are read from a folder. The product's own atoms sit in `definition/atoms/` with their code in `packages/web/src/blocks/`. A block of your own sits in a folder you name in `inregister.json`:

```json
{ "targets": ["web"], "registerFrom": ["../registered"] }
```

Each folder is read like `atoms/`: every `.json` file in it is a card. The sample's `registered/` folder holds `wordmark`, `band`, `mosaic` and others, written the way a company would write its own. They are the sample company's, not the product's: a release and your registry do not have them. For a filled section use `stack` with `wash` or `surface`.

### The card

```json
{
  "name": "wordmark",
  "level": "atom",
  "kind": "coded",
  "purpose": "The product's name drawn as a mark. It names the product. It is not a heading.",
  "aliases": ["logo", "brand-mark", "logotype"],
  "targets": { "web": "wordmark/web.ts" },
  "control": "self",
  "text": { "name": { "shape": "plain", "required": true, "purpose": "The first part of the name." } }
}
```

| Field | Meaning |
|---|---|
| `name` | Unique, lower-case words joined by `-`. The element is `ir-<name>` |
| `level` | `atom` or `block` ([0066](decisions/0066-atoms-blocks-and-pages.md)) |
| `purpose` | One sentence. People and AI tools search it |
| `aliases` | Other names people search for. An alias may not be the name or alias of another entry (IR119) |
| `targets` | The file that draws it per target, read from the card's own folder: `{ "web": "wordmark/web.ts" }` |
| `control` | For an atom: the one element it makes once and keeps, by tag (`button`, `input`, `a`), or `self` when it draws on its own element. A behaviour writes to it, so a redraw changes its words, attributes and children, never the element itself (IR714, [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). See [An atom keeps its control](#an-atom-keeps-its-control) |
| `remakes` | For an atom: the settings that choose which element its control is, such as a heading's `rank` or a region's `kind`. The browser cannot change an element's tag, so these make the control again. Put a behaviour on such an atom only where they do not change after the first draw |
| `props` | Settings. In the shorthand: `{ "size?": "regular | small" }` |
| `passes` | Retired ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). A card that still writes it is refused (IR142). A part a page should reach is named with a `handle` in a composition, and a use sets `<handle>.<setting>`; the owner holds a setting fixed with a lock in `locks.json` |
| `text` | Words. Each has `shape` (`plain` or `with-blanks`), `required`, `purpose`, and `blanks` for the ones the atom fills itself, such as `value` in `"{value} degrees"`, so a shared word given there keeps them |
| `slots` | Places other blocks can be put |
| `events` | Events it raises, each with the shape of what it carries |
| `together` | Settings that only make sense together, or that fight, on one use: a list of rules `{ "if", "needs", "refuses", "why" }`, such as `{ "if": "split", "needs": "proportions", "why": "..." }` or `{ "if": "density", "refuses": "tap", "why": "..." }`. A setting is named alone, with a value (`{ "kind": "inline" }`), or with a list of values. A word counts as a setting. `needs` may be a list of settings, any one of which is enough (`"needs": [{ "kind": "inline" }, { "look": "trail" }]`). A rule with `unless` says nothing where that setting is met (`{ "if": "resources", "refuses": "days", "unless": { "view": "timeline" } }`). The check refuses a use that breaks a rule, with the `why` in the message (IR136, [0039](decisions/0039-settings-that-go-together-and-a-button-size-of-words.md)) |
| `print` | Whether the block is on paper when a use says nothing: `hidden` for a control, navigation or an overlay, `prints` for content. Left out, a coded block made only from blocks hidden in print is hidden too, and any other block prints. Every use of any block may still say `print: show`, `hide` or `only` (IR140, [0032](decisions/0032-print-looks-are-brand-settings.md)) |

On a coded block, each setting and word is an attribute of its element, so each name is one lower-case word, such as `newwindowlabel`.

### The code

The element is exported under a name made from the card's name: `wordmark` is `IrWordmark`, and `toggle-button` is `IrToggleButton` (IR702 if it is missing). It extends `IrBlock` and calls `reflect` so each watched attribute is also a property:

```ts
import { IrBlock, reflect } from '@inregister/release/core';

export class IrNote extends IrBlock {
  static readonly observedAttributes = ['text'] as const;
  declare text: string;

  protected override update(): void {
    this.paint('ir:relative ir:inline-block ir:text-ir-size-small ir:text-ir-muted');
    this.inner('span').textContent = this.getAttribute('text') ?? '';
  }
}

reflect(IrNote);
```

Each utility has `ir:` in front, as in the product's own blocks: the registry builds a registered block's classes with the product's stylesheet ([0045](decisions/0045-block-utilities-carry-the-ir-prefix.md)).

A site built on a release imports `IrBlock` and `reflect` from `@inregister/release/core`, the same copy its blocks register with. Where the package is not installed (the release is only a folder), import from the generated `web/release` file instead. Inside this repository, import from the file by path (the sample's `registered/wordmark/web.ts` does: `../../packages/web/src/blocks/base.ts`).

What `IrBlock` gives a block:

| Method | Does |
|---|---|
| `update()` | You write this. It draws the block from its attributes. Called on connect and on every change |
| `paint(classes)` | Sets the block's own utility classes, leaving any class the page author added |
| `inner(tag)`, `wrap(tag)` | Make sure the block holds one child of that tag (`inner`), or that everything put inside it sits in one real element (`wrap`) |
| `choice`, `flag`, `count` | Read an attribute that is one of a few values, yes or no, or a number |
| `pass(target, name, value)` | Copy an attribute to an inner element, or remove it |
| `raise(name, detail)` | Raise one of the card's events, bubbling |
| `raiseAndWait(name, detail)` | The same, and returns a promise for the whole run of the action the page tied to it. A button uses this to ignore a second press and show a spinner. Buttons under `hold-together` are held with it ([0093](decisions/0093-buttons-that-share-a-save-are-held-together.md)) |
| `language()` | The language of the page around the block, for `Intl` formatting |

The registration needs no code: `generate` writes `generated/web/registered.ts`, which exports `registerOwnBlocks()`, one `register` call for each coded card. The web target calls it and nothing else. There is no second way in. It is a call, not an import for its side effect, so a bundler cannot drop it as unused, even in a package marked `"sideEffects": false`. Imports in the file have no extension, so keep the code out of a folder that holds a file of the same name (IR713).

## A site's own atom, from card to page

An atom that draws rows of data, such as a chart. Three things to write, and one call to make.

**The card**, at `definition/own/sales-bars.json`, with `"registerFrom": ["own"]` in `inregister.json`:

<!-- own-atom:card -->
```json
{
  "name": "sales-bars",
  "level": "atom",
  "kind": "coded",
  "purpose": "Sales by place as bars, each with its name and number.",
  "targets": { "web": "sales-bars/web.ts" },
  "control": "self",
  "props": { "rows": [{ "label": "string", "value": "number" }] },
  "text": { "label": { "shape": "plain", "required": true, "purpose": "Names the chart for a screen reader." } }
}
```

**The code**, at `definition/own/sales-bars/web.ts`:

<!-- own-atom:code -->
```ts
import { IrBlock, reflect } from '@inregister/release/core';

export interface Row {
  readonly label: string;
  readonly value: number;
}

export class IrSalesBars extends IrBlock {
  static readonly observedAttributes = ['rows', 'label'] as const;
  declare rows: readonly Row[];

  protected override update(): void {
    // Until the page hands the rows over, `rows` is empty text.
    const rows = Array.isArray(this.rows) ? this.rows : [];
    const most = Math.max(1, ...rows.map(row => row.value));
    const numbers = new Intl.NumberFormat(this.language());
    this.setAttribute('role', 'group');
    this.setAttribute('aria-label', this.getAttribute('label') ?? '');
    this.fillWith(this, rows.map(row => {
      const line = document.createElement('div');
      const name = document.createElement('span');
      const amount = document.createElement('span');
      const bar = document.createElement('div');
      name.textContent = `${row.label} `;
      amount.textContent = numbers.format(row.value);
      // Every look is a brand setting, so a change of brand redraws it with no script.
      bar.style.width = `${(row.value / most) * 100}%`;
      bar.style.height = 'var(--space-2)';
      bar.style.background = 'var(--color-action)';
      line.append(name, amount, bar);
      return line;
    }));
  }
}

reflect(IrSalesBars);
```

**The page** hands the rows over as a bind: `{ "sales-bars": { "rows": "@data.sales", "label": "#sales.title" } }`.

**The site** registers its own atoms once, before the page is defined. `generate` writes `web/registered.ts` for this. Nothing else calls it, so leave it out and the element stays an empty box:

<!-- own-atom:app -->
```js
import { definePage, useDefinition } from '@inregister/release/core';
import './src/inregister/web/blocks.js'; // the product's atoms the pages use
import { registerOwnBlocks } from './src/inregister/web/registered'; // the site's own atoms
import definition from './src/inregister/web/definition.json';

registerOwnBlocks();
useDefinition(definition);
definePage();
```

A site that writes `ir-` elements by hand calls `defineBlocks()` after `registerOwnBlocks()`.

### Lists and objects

A setting whose shape is a list or an object, such as `rows` above, arrives as a property, never as an attribute. There is one way to take it:

- List the setting in `observedAttributes`, `declare` it, and call `reflect`. Do not give it a class field with a value, or a setter of your own.
- Read `this.rows` in `update()`. A new value draws the atom again. So does a value set before the element was defined.
- Set a new list, not the same one changed in place: `chart.rows = [...chart.rows, row]`.
- When the page takes the value away, such as when a visitor signs out, the property is cleared and the atom is drawn again. `this.rows` is empty text then, as before the first value, so keep the `Array.isArray` test and keep no copy of your own.
- A server's HTML does not hold the list itself. The atom is drawn from it again when the browser hands it over.

### On a server

`web/registered.ts` is safe to import on a server, as Next does for a client component. By itself it draws nothing there.

To have your own atoms in the HTML a server draws, import `web/server.js` first, then register them:

```js
import { renderPageToHtml } from '@inregister/release/server'; // first: it brings the document your atoms are made in
import { registerOwnBlocks } from './src/inregister/web/registered';

registerOwnBlocks();
const html = renderPageToHtml({ definition, page: 'home-page', language: 'en' });
```

- The order matters. With the core loaded first, your atoms' elements are left empty for the browser to fill, and the console says so.
- `update()` runs once on the server and again in the browser, over what the server drew. So write it to draw the whole atom each time, and never to add to what is there.
- An atom that throws on the server, such as one that needs a canvas, is left empty for the browser, and the console names it. The rest of the page is drawn.
- `inregister draw` and the registry run no code of yours, so they leave your own atoms empty.

### Its look on a site built on a release

A release's stylesheet has rules only for the classes the product's atoms write. A new `ir:` class of your own, such as `ir:gap-ir-3` if no product atom writes it, draws with no CSS, and `generate` names each one. A registry run from this repository (`bun run serve`) does build them for the pages it draws; a release and `generate` do not. So set the look on the element's style from a brand setting, as the chart above does, or write the rule in your site's own CSS. A site with Tailwind v4 may use the preset and write the class without `ir:` ([using in a site](using-in-a-site.md)); the check then warns IR717, which speaks for the registry's build.

### When the brand changes

A look written as CSS, such as `var(--color-action)` or an `ir:` utility, follows a change of brand by itself. An atom that reads a brand setting in script, such as a chart on a canvas, says so, and is drawn again when a registry's brand arrives over `/live` (`followBrand` or `followRegistry`) or `data-brand` changes:

```ts
export class IrTrend extends IrBlock {
  protected override readonly drawsOnBrand = true;

  protected override update(): void {
    const colour = getComputedStyle(this).getPropertyValue('--color-action').trim();
    // draw with it
  }
}
```

A site that changes brand settings another way says so with `document.dispatchEvent(new CustomEvent('ir-brand'))`.

### What the check reads

Only atoms are coded, so the check reads a coded atom's card and its code, with patterns. It does not run the code. It reads the files the code imports from its own folder too.

| Code | It refuses |
|---|---|
| IR701 | A coded block whose card names no code, or names a file that is not there |
| IR702 | Web code that does not export the element under the expected name |
| IR706 | The code makes a browser element that another atom covers (`button`, `a`, `input`, `select`, `textarea`, `h1` to `h6`, `img`, `label`, `dialog`...). The message names the atom to use. An atom may make its own control (`control`) and the elements it covers itself; any other structural element it must name in `alsoMakes` with the reason, such as `"alsoMakes": { "p": "why" }`. A control it may not name there (IR715): make a composition of the atom and the block that is that control |
| IR707 | The code writes or copies markup (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `createContextualFragment`, `DOMParser`, `cloneNode` and the like). For a site's own atom, also an element named by a value worked out while the page runs |
| IR708 | The code has words typed in. This holds for atoms too |
| IR709 | The code has a colour typed in. This holds for atoms too |
| IR712 | Warning. A page uses an entry that a target in `inregister.json` cannot draw |
| IR713 | Web code that sits beside a file of the same name (its card), where an import without an extension could reach the wrong one |
| IR715 | An atom that lists a control (`button`, `a`, `input`, `select`, `textarea`, `summary`, `details`) in `alsoMakes`. No atom may, the product's own included; the one exception is the links inside rich text's document ([0068](decisions/0068-no-atom-draws-a-control-it-does-not-keep.md)). Make it a composition of the atom and the block that is that control, as `removable-tag` and `linked-image` are |
| IR714 | An atom whose card names no `control`, or names one that is not an element name or `self`, or a `remakes` that names no setting of the card |
| IR716 | Warning, for a site's own atom. A look typed into the code: a length in a look utility (`ir:h-[0.75rem]`, `ir:rounded-[2px]`, `ir:text-[1.75rem]`) or on its style (`style.borderRadius = '2px'`), or a mix with a typed share (`color-mix(... 40% ...)`). The fix names the utility that reads a brand setting: a space step (`ir:h-ir-3`), a corner (`ir:rounded-ir-control`), a type size, a tracking or leading step, or the rule width. Geometry may stay: a view box, plot margins as plain numbers, a share of the box (`ir:w-[18%]`), grid tracks, insets and moves, and any length that reads a setting with `var()` |
| IR717 | Warning, for a site's own atom. A utility written without `ir:`, such as `overflow-visible`. The registry builds a registered atom's classes with the product's stylesheet, where every utility starts with `ir:`, so the class makes nothing. Write `ir:overflow-visible` |
| IR718 | An atom's code writes a look as text: `cssText`, a `style` attribute or `element.style = '...'`, or a stylesheet of its own. Use the `ir:` utilities, or set one property by name with `style.setProperty` for a value worked out while the page runs |
| IR719 | A site's own atom names a control that a product atom already makes, such as `button`, `a`, `input` or `h3`. The fix names the atom: register a composition that holds it. `div`, `span`, `self`, `svg` and an element no product atom makes, such as `canvas`, are welcome ([0128](decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md)) |
| IR720 | A coded card above atom level. Only atoms are coded: write it as a composition ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| IR721 | An atom's code makes an `ir-` element: with `createElement`, `new IrButton()` or markup. An atom makes no other atom, and no other of itself. Write a composition that places both. A selector or `closest` that only reads one is fine |
| IR723 | A site's own atom that draws what the product's atoms already are, whatever its `alsoMakes` says: a whole atom (`h3`, `img`, `video`, `form`, `nav`...), parts of two atoms (`p` and `li`), or a plain element given a role such as `button` or `heading`. A chart may list the parts of one, such as `ul` and `li` for its figures. Write a composition that places both ([0137](decisions/0137-a-sites-atom-and-also-makes.md)) |

So a site's own atom is one the product does not have. It makes its control and plain wrappers (`div`, `span`), and no `ir-` element. Write each element name out in full so it can be read.

## An atom keeps its control

An atom makes its control once, the `<button>` inside `ir-button` or the `<input>` inside `ir-text-field`, and never replaces it ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). A redraw sets words, attributes and children on the same element. While a required word is missing the atom draws nothing, but it keeps the control and puts the same one back when the word returns. `inner(tag)` in `base.ts` does this for you: it hands back the element it made before.

An atom is told its role, and never guesses it. It does not look at what is round it (no `closest('[role=menu]')`) to decide how to draw. The block that holds it says so from outside: a menu sets `data-ir-row` on each button before it draws, and the button draws as a row. A composition says so with a look on the atom that holds the buttons, such as the row of the composed tabs.

The accessibility gate proves it (`bun run a11y redraw`): it draws every atom, sets each attribute it watches to each value worth trying and takes it off again, and fails if the element its card names as `control` is ever a different one.

## Word keys and their roles

A block receives each word as an attribute. The name is set by the job the word does, so the same job can have different names on different blocks. This is on purpose and the names are not changed:

| Role | Name | Blocks |
|---|---|---|
| What a control or link says | `label` | button, link, badge |
| A line or paragraph | `text` | text, heading, field label, field hint, field error |
| The one line a box is about | `headline` | alert |
| What a picture shows | `description` | image |
| The tone, said in words | `toneword` | alert |

Look at the block's card (`bun run find <name>`) for its exact words. A word the page asks for that the language does not have shows as nothing. In development the console says so once, naming the key and the language. A required word is also caught by the check (IR203).

## What a framework may do to a block

A framework that owns the page (React, Vue, Svelte) keeps its own picture of it and changes it by adding, removing and moving the children of an element. A block must not disagree with that picture. [0022](decisions/0022-blocks-and-frameworks-that-own-the-dom.md) sets the rule: the block keeps the light DOM and does not move the children a framework owns. Each card with a slot says what the page may do, in `children`, and the check refuses a coded block with a slot that does not say (IR134).

| `children` | What the block does | What the page may do |
|---|---|---|
| `free` | Never moves or wraps its children. It marks them where they stand (`role="listitem"` on each child of `list`, `role="term"` and `"definition"` in `term-list`) and keeps what it mirrors true when they change. | Anything: add, remove, reorder. `list`, `term-list`, `row`, `stack`, `columns`, `masonry`, `card`, `container`, `select`, `combobox` and the rest that only lay children out. |
| `keyed` | Leaves every child where it is and builds its own parts beside them. It removes the parts of a child that left. | Add, remove and reorder, if each child has a stable key. No product block is keyed now that tabs is a composition (#174); the kind stays for a company's own coded blocks. |
| `stable` | Takes its children once, when it first draws, into a real element it needs (`form`, `fieldset`, `dialog`, `details`, `figure`). | Give it one wrapper child and change what is inside the wrapper. Do not add or remove its direct children: the block says so once in the console. To change them, draw the block again with a new `key`. |

How a framework sets things on a block:

- **`className`.** A block puts its own classes back if a framework replaces the `class` attribute, so the look survives a re-render. Classes the page sets are the page's.
- **`id` and `aria-*`.** On a block that is itself the element (`list`, `row`) they stay on the block. On a block that draws one real element for a screen reader to find (`form`, `figure`, `field-group`, `image`, `link`) they are handed to that element.
- **State.** `disclosure` has `open`, a field has `value`, a choice has `checked`, a toggle button has `pressed`. The page can set each at any time. A change a person makes is raised as `change` and is also written to the setting, so a page that follows the event and sets the same value again changes nothing.
- **Children of a choice.** `toggle-button` and `radio` take a `content` slot: blocks shown after the words, such as an icon.

React example, a list with items the app adds and removes:

```tsx
<ir-list kind="bare">
  {plans.map(plan => (
    <ir-text key={plan.id} text={plan.name} />
  ))}
</ir-list>
```

A composition, such as the tabs or the sortable list, is not an element: React, Vue and plain HTML draw it through a page, with `ir-page`, and the page's runtime keeps each item by its key (0055). The scenario that proves the atoms is `apps/react-demo/test/scenario.ts`, and the one that proves the compositions is `tools/frameworks/page-scenario.ts`. `bun test` runs them in a fake DOM and `bun run frameworks` runs them in Chromium, on every pull request. A list is also proved under Vue, whose keyed patch moves nodes its own way: `tools/frameworks/vue-scenario.ts`, run the same two ways. Neither proves what a real screen reader says; that needs a person with VoiceOver and NVDA.

## The rules a block must follow

1. **Every value is a brand setting.** No colour, size, radius, shadow, font or timing is typed into a block. Use the utility classes the stylesheet maps onto settings: `ir:bg-ir-button-surface`, `ir:rounded-ir-control`, `ir:text-ir-size-small`, `ir:p-ir-2`. Write `ir:` before every utility, Tailwind's own too (`ir:flex`, `ir:md:grid-cols-2`, `ir:hover:underline`), so a site's own Tailwind that reads the blocks' code finds no name it knows ([0045](decisions/0045-block-utilities-carry-the-ir-prefix.md)). A class the brand stylesheet writes (`ir-gap-4`) has no `ir:`. `bun run frameworks` fails on any other class a block puts on an element. A value the stylesheet does not map yet needs a setting. See [brands](brands.md#when-a-block-needs-a-setting-that-does-not-exist). The check holds code to this (IR709 for a colour, and for a site's own atom IR716 for a length or a mix typed into a look and IR717 for a utility without `ir:`), and a test holds the product's atoms to it.
2. **No words.** A block draws only the words it is given by attribute. Words come from the words files or from content. A word a screen reader needs, such as the label of an icon button, is a required text slot, so a page cannot leave it out (IR203). Set text with `textContent`, so words can never be read as markup.
3. **WCAG 2.2 Level AA, proved by the gate.** See [accessibility](accessibility.md). In short: use the browser's own element where there is one, give every control an accessible name, keep focus visible, keep targets at least `--tap-min`, never rely on hover alone, honour `prefers-reduced-motion`, and look right in all three sample brands.
4. **Use an atom, not a hand-rolled one.** If something needs a button, a link, a field or a heading beside what an atom draws, write a composition that places the atom and `button`, `link`, a field or `heading`. The atom's code makes neither the browser element (IR706) nor the `ir-` one (IR721).
5. **Code only an atom the product does not have.** A site's own atom may not name a control a product atom makes (IR719): compose that atom. Its code writes no markup and no look as text (IR707, IR718), and nothing above atom level is coded (IR720).
6. **Watch exactly what the card lists.** `observedAttributes` must be every setting and every word on the card, and nothing else. A test checks this for every block. When a product atom writes an attribute or a style on its own tag, or on the tags of what it holds, add it to the lists in `packages/web/src/render/as-drawn.ts` too: whatever is not listed is taken off when a page a server drew is taken over.
7. **Work with every brand and language.** Right to left included: use logical properties (`start`, `end`, `ms`, `me`).
8. **Left out on purpose?** If the name is on [the left-out list](reference/left-out.md), registering a block with that name is allowed, and is your decision. Read the reason first.
9. **Icons are drawn by name.** Call `drawIcon` with a name, from the brand's set; never a path or a list in the block.
10. **Two settings that fight are said on the card.** When one setting undoes another, or does nothing without it, write a rule in the card's `together`, with a `why`, so the check refuses the use (IR136) instead of the block quietly picking one. It is the only place such a rule goes. The block still draws something sensible if both arrive at run time.
11. **A setting name is not one the element already has.** A setting is also a property of the element, so `blur`, `focus`, `click`, `remove` or `hidden` would hide what the browser gives every element. Name it for what it does, such as `backdropblur`.

12. **What a block is handed is text.** Words, names and labels can come from data or from the registry. Write them with `textContent`, never `innerHTML`. A block of your own that wraps another library, such as a chart, must watch for this most: several chart libraries write the names they are given into their tooltips and legends as HTML. Escape each name, label, unit and category first, or turn that part off, and test with a name such as `<img src=x onerror=alert(1)>`: it must be drawn as those letters.
## A button with nothing to do

"Clear filters" has nothing to clear until a filter is set. Leave it enabled. A press with nothing set changes nothing, the count of results beside it already says so, and the button stays where it is, with focus on it after a press. A disabled button needs a `reason` (IR215), and words such as "No filters are set" only say what the empty fields already show. A button that comes and goes with `when` moves what is beside it. When the button pressed is taken away, focus moves to what comes next, so a person using the keyboard lands somewhere else than where they were.

Disable a button, with its reason, when a person can do something to make it work, such as "Pick a row first".

## A list that the open item replaces

On a phone the open item often takes the list's place, with a Back button. Focus follows by itself. Opening puts it on the first thing to press in what arrived. Back puts it on the item that was opened, or on the next one if that item has gone. Nothing is written for this. Give the list's `each` a `key`, so an item is known after the list is drawn again.

Draw the open item once. A list that stays beside it on wide screens is what you write twice, one for each width, so nothing typed is lost when the window changes size:

```json
[
  { "stack": { "screens": "lg", "children": [{ "button": { "each": "@local.rows", "key": "@item", "label": "@item", "on press": { "set": { "local.open": "@item" } } } }] } },
  { "stack": { "screens": "max-lg", "when": { "@local.open": "equals", "to": "" }, "children": [{ "button": { "each": "@local.rows", "key": "@item", "label": "@item", "on press": { "set": { "local.open": "@item" } } } }] } },
  {
    "stack": {
      "when": { "@local.open": "match", "to": "", "then": false, "else": true },
      "children": [
        { "button": { "label": "@text.back", "screens": "max-lg", "on press": { "set": { "local.open": "" } } } },
        { "text-field": { "name": "message", "label": "@text.message" } }
      ]
    }
  }
]
```

Write the two lists and the open item next to each other: what takes another's place is what focus goes into. Keep Back outside anything that waits for a call, so it is there at once. A browser that gives a button no focus on a tap, as Safari does, has none to move.

## One Save button that waits for a valid form

The product's way: the button stays on, and the form says what is missing. Do not disable it until the form is valid, and do not write your own rule that turns it on. A disabled button has to show its reason (IR215), and one reason cannot say which field is wrong. A button left on can be pressed, and the press puts focus on the first field that does not fit and says why.

Do not draw two Save buttons and swap them with `when`. Put the fields and one button with `submits` in a `form`. The browser checks the fields first: `required` on a field, `kind` (an email, a web address), `minlength`, `maxlength` and `digits`, with your own words in `invalid`. `on submit` runs only when they pass, so it can save and then close the window.

```json
{ "form": {
    "on submit": [{ "set": { "local.note": "saved" } }, { "close": "edit" }],
    "children": [
      { "text-field": { "name": "email", "kind": "email", "required": true, "label": "#team.email" } },
      { "button": { "submits": true, "label": "#team.save" } }
    ] } }
```

What the field's own attributes do not say, a constraint does. A state owner names a rule, an action says which inputs must meet it in `"must"`, and the words are content:

```json
{
  "constraints": { "team.same-password": { "rule": "matches", "field": "password" } },
  "actions": {
    "team.join": {
      "purpose": "Joins the team with the password typed twice.",
      "call": "team.join",
      "must": { "again": ["team.same-password"] }
    }
  }
}
```

- The words are `constraint.team.same-password`, or `constraint.matches` for every use, in every language. They are shown on the field, and nothing is called or set until the rule holds.
- A rule across fields, such as a second password that must match the first, is `matches`. The rules are a closed list, with no pattern and no formula: see [what an input must be](definition-format.md#what-an-input-must-be).
- A site that makes its own contract layer gives it `constraints: definition.contract.constraints`. These rules are not security: the backend checks again.
- The browser's own checks, above, still say the browser's own messages. To show your words while a person types, use a `field-error` with `when`. It marks the field and is read out, and it does not hold the send.

## Choices and settings

### A choice between picture cards

A `radio` with `look: "card"` is a card: what is in `content` sits above the label, the dot is not drawn, and the chosen card has a thicker edge and heavier words. It is still a radio, so a screen reader reads it and the arrow keys move between cards. A picture that says no more than the label takes no words of its own.

```json
{ "field-group": { "legend": "#prefs.theme", "look": "bare", "children": [
    { "row": { "narrow": "wrap", "children": [
        { "radio": { "name": "theme", "value": "light", "checked": true, "look": "card", "label": "#prefs.light",
                     "children": [{ "image": { "name": "logo" } }] } },
        { "radio": { "name": "theme", "value": "dark", "look": "card", "label": "#prefs.dark",
                     "children": [{ "image": { "name": "logo" } }] } }
    ] } }
] } }
```

### A list of settings, the control at the end of each line

`switch` and `checkbox` take `controlplace: "end"`: the label comes first and the control is at the end of the whole line. A `field-hint` with the same `for`, placed after it, is the line of help under the label, and is read out with the control.

```json
{ "stack": { "gap": 0, "children": [
    { "switch": { "name": "digest", "field": "digest", "controlplace": "end", "label": "#prefs.digest" } },
    { "field-hint": { "for": "digest", "text": "#prefs.digestHelp" } }
] } }
```

### A menu or a button from a picture

An avatar that opens an account menu, or a flag that opens a language menu, is a `card` holding the picture and a `menu`, with the menu's button set to cover the card (`trigger.cover`). A press anywhere on the card, the picture too, opens the menu. By keyboard the button is one Tab stop, and the menu works as any menu does. Do not make a new block, and do not put a press on the picture.

```json
{ "card": { "emphasis": "bare", "padding": 1, "children": [
  { "row": { "gap": 1, "align": "center", "children": [
    { "avatar": { "name": "#account.name", "initials": "#account.initials" } },
    { "menu": {
      "label": "#account.menu",
      "trigger.cover": true, "trigger.emphasis": "text", "trigger.icon": "down", "trigger.iconalone": true, "trigger.arrow": "none",
      "items": [
        { "button": { "label": "#account.settings" } },
        { "button": { "label": "#account.signout" } }
      ] } }
  ] } }
] } }
```

The button needs words, which are its name. To show only the picture and a small arrow, give it `trigger.icon` with `trigger.iconalone`; to show a name beside the picture, leave those two out. For a language menu, put an `image` of the flag where the `avatar` is, and give the items the languages.

The `popover` recipe is opened by an avatar the same way: put it where the `menu` is, with `trigger.cover`, and `"arrow": "none"` in place of `trigger.arrow`. Its button takes any button setting as `trigger.<setting>`, such as `trigger.iconsize` for a smaller or larger icon.

A picture that is a plain button, with no menu, is the same card with a `button` where the `menu` is: `cover`, `emphasis: text`, its `label`, and an `icon` with `iconalone` for the symbol beside the picture. Put the two in a row with a `gap`, not `overlap`, which draws the picture over the button. A button cannot be the picture alone, with no symbol.

### A search that finds nothing

Give the `combobox` recipe `empty`, such as "No language found". It shows under the field and is read out when nothing in the list fits.

```json
{ "combobox": { "name": "language", "label": "#prefs.language", "result": "#prefs.language1", "results": "#prefs.languages",
                "empty": "#prefs.noLanguage", "children": [{ "option": { "value": "en", "label": "#prefs.english" } }] } }
```

### A command menu

No new block: a `text-field`, and a `stack` of `option` blocks with `filter` and `active-descendant`, in a `dialog`. With `stays`, the first match is ready for Enter and Escape closes the dialog at once. `on take` gives the option's `value`, not only its words. Options may stand in `option-group` blocks.

```json
{ "stack": { "gap": 2, "children": [
  { "text-field": { "name": "command", "label": "#search.label", "handle": "field",
                    "behaviours": [{ "live-value": {} }], "on value": { "set": { "local.typed": "@event.value" } } } },
  { "stack": { "look": "menu", "gap": 0, "handle": "list",
    "behaviours": [{ "filter": { "typed": "@local.typed" } }, { "active-descendant": { "field": "@handle.field", "open": true, "stays": true } }],
    "on take": { "raise": { "pick": { "value": "@event.value" } } },
    "children": [{ "option-group": { "label": "#search.places", "options": [{ "option": { "value": "/tasks", "label": "#search.tasks" } }] } }] } }
] } }
```

### A keyboard shortcut

Put `shortcut` on the button that does the thing. The keys press that button, so there is one action and two ways to it.

```json
{ "button": { "label": "#search.open", "behaviours": [{ "shortcut": { "keys": "Mod+K" } }], "on press": { "open": "search" } } }
```

`Mod` is Control, or Command on a Mac. One of Mod, Control, Alt or Meta is needed (IR159, WCAG 2.1.4). With Mod, Control or Meta the keys also work while a person types in a field, but for the keys a field uses itself (A, C, V, X, Y, Z, B, I, U, the arrows, Backspace, Delete and Enter) and a key the field has taken. With Alt alone they leave a field be. Pressed again, they close the dialog or drawer the button opened; behind any other one they do nothing. The button says them in `aria-keyshortcuts`; show them to people who can see with the `key` atom or in the button's words.

### A side column of a set width

`columns` with `proportions: "side:rest"` holds the first block at the brand's `--side-column-width`, such as `20rem`, which is its `--sidebar-width` unless it says another, and gives the second the rest. Below the `split` screen size they are one column, the side one first. `rest:side` puts the side column last. `sidewidth` names another width for it, a step of the `maxwidth` scale such as `regular`, for a page whose side column is not as wide as its side bar. For a share of the room, `1:4` is a fifth beside four fifths.

```json
{ "columns": { "proportions": "side:rest", "split": "lg", "gap": 6, "children": [
    { "region": { "kind": "navigation", "look": "side", "label": "#prefs.menu", "children": [{ "link": { "to": "/how-it-works", "label": "#prefs.profile" } }] } },
    { "stack": { "children": [{ "field-label": { "for": "bio", "text": "#prefs.bio" } }, { "text-area": { "field": "bio", "name": "bio", "placeholder": "#prefs.bioExample" } }] } }
] } }
```

### A main part inset beside a side bar

A page ground, and on it one rounded panel that fills what is left beside the side bar, with room round it. It is stacks and a row, with no new setting. The outer stack is the ground (`surface: raised`, so set the brand's `--color-raised` apart from `--color-surface`). The row holds the side bar and a column with `height: screen` and `padding`, which is the room round the panel. The panel is a `stack` with `surface`, `round`, `padding` and `push: last-down`, which makes it fill the column. Put what it shows in one stack and a `spacer` after it: the push moves the last thing to the bottom, and the spacer takes that place. Give the page `"frame": "plain"`, or the frame's padding is added round all of it.

```json
{ "stack": { "surface": "raised", "height": "screen", "gap": 0, "children": [
  { "row": { "narrow": "keep", "grow": "second", "align": "stretch", "gap": 0, "children": [
    { "stack": { "look": "side", "edge": "none", "height": "stays", "screens": "lg", "children": [{ "link": { "to": "/how-it-works", "label": "#prefs.profile" } }] } },
    { "stack": { "height": "screen", "padding": 2, "children": [
      { "stack": { "surface": "page", "round": "card", "padding": 4, "push": "last-down", "children": [
        { "stack": { "children": [{ "heading": { "rank": 1, "text": "#prefs.profile" } }] } },
        { "spacer": {} }
      ] } }
    ] } }
  ] } }
] } }
```

A shadow under the panel is `"shadow": "low"` on it, a step of the brand's shadows. To float it only beside the side bar, write its corner, its shadow and the room round it by screen: `"round": "none lg:card"`, `"shadow": "none lg:low"` and, on the column, `"padding": "0 lg:2"`. For room that differs above, such as none under a bar on a wide screen, `"paddingstart": "2 lg:0"`. Write `padding` with the same screen size where both change: at a size only `padding` names, it wins.

Below the `lg` screen size the side bar is not shown, and the panel takes the whole width. Put a `drawer` with the same links in the panel for those screens.

## A picker made from parts

Look here before you write one. `search-select` is a button that opens a list with a search box over it. With `labelunseen` it stands in the `start` of a text field, such as a list of countries beside a phone number. With `value` its button says the words of that choice at once.

For a header, a footer or a button of your own, write the panel from parts. A button with `disclose` opens a `card` with `anchor-position`, `dismiss` (the button in `besides`) and `focus-restore` (`into`). In it, the words above, a `stack` with `look: options`, and what comes below. The stack takes `pick-option` and `roving-focus`. `on choose` closes the panel. `on named` gives the words of the choice, also when only a value was given.

```json
{ "card": { "emphasis": "menu", "handle": "panel",
    "behaviours": [{ "anchor-position": { "anchor": "@handle.trigger", "active": "@local.open" } }, { "dismiss": { "active": "@local.open", "besides": "@handle.trigger" } }, { "focus-restore": { "active": "@local.open", "into": true } }],
    "on dismiss": { "set": { "local.open": false } },
    "children": [
      { "text": { "text": "@text.heading" } },
      { "stack": { "look": "options", "gap": 0,
        "behaviours": [{ "pick-option": { "value": "@local.chosen", "labelledby": "@handle.name" } }, { "roving-focus": { "orientation": "vertical" } }],
        "on named": { "set": { "local.words": "@event.words" } },
        "on choose": { "set": { "local.chosen": "@event.value", "local.open": false } },
        "children": [{ "outlet": "options" }] } },
      { "button": { "emphasis": "quiet", "label": "@text.manage" } }
    ] } }
```

To search the list, put a `text-field` over it and use `filter` and `active-descendant` with `on take`, as `search-select` does. `active-descendant` takes the choice already made as `picked`, which leaves the search box empty.

## Words with a count, such as "+12 more"

A composition may name a shared word and fill its blanks from its own props or state. The word has a form for each number case, so every language counts its own way.

```json
{ "popover": { "label": { "#orders.more": { "count": { "@props.entries": "count" } } } } }
```

```json
{ "orders.more": { "one": "+{count} more", "other": "+{count} more" } }
```

A composition cannot fill the blanks of one of its own `text` slots (IR201). Name the shared word where the count is.

## The steps of a task

The `step-marker` recipe is a stepper: a list of steps, the current one marked, each a button. With `equal` the steps share the width and the lines between them fill it. It is a `list` with `look: steps`, not a set of tabs. Use tabs only where each step has its own panel on the page.

## A date that is picked and not typed

A read-only `text-field` with `disclose` opens nothing, since read only means the value may not change. Where the part it opens is how the value is set, such as a calendar, give `disclose` `picker: true`. A press, the Down arrow, Enter and Space then open it.

## A large button beside normal ones

A call to action that is taller than the other buttons is `"density": "roomy"` on that one `button` or `outside-link`. The brand says how tall it is, `--control-height-roomy` (56px unless it says), and no second brand or `brand-section` is needed. `size` sets its words and `paddinginline` its sides.

```json
{ "button": { "label": "#hero.start", "density": "roomy", "size": "lede", "paddinginline": "6" } }
```

## Small round page buttons

Pages turned by buttons are the `pagination-buttons` recipe, and links with addresses are `pagination-pages`. The brand sizes them for page buttons alone, so no second brand and no `brand-section` is needed: `--pages-size` (24px or more), `--pages-radius`, `--pages-icon-size` and `--pages-padding-inline`. The arrows take the same size as the numbers. With `"arrows": "icon-only"` a small `--pages-padding-inline`, such as space step 1, keeps them square.

```css
--pages-size: 1.625rem;
--pages-radius: 999px;
--pages-icon-size: 0.875rem;
--pages-padding-inline: var(--space-1);
```

## A button named by a label above it

A menu that picks a sort order can show only its value. Give the button, or the `menu` recipe, a `field`, and put a `field-label` with the same `for` above it.

```json
{ "field-label": { "for": "sort", "text": "#list.sortBy" } },
{ "menu": { "field": "sort", "label": "#list.newest" } }
```

A screen reader says "Sort by Newest": the label, then what the button shows, so the visible words are part of the name (WCAG 2.5.3). Pressing the label presses the button. The check refuses a `field` with no label, and a label with no field.

## What a control can say and do

| Setting or behaviour | On | What it does |
|---|---|---|
| `controlsize` | checkbox, radio, switch, button, toggle-button | The whole control `small` or `large` |
| `spokenlabel` | button, link, toggle-button, checkbox, radio, switch | A fuller spoken name that holds the words shown (IR235) |
| `description` | the same | A second line, read after the name |
| `iconplace: top` | button, link | The icon above the words |
| `readonly` | checkbox, switch, slider | Read, sent with the form, not changed |
| `waiting` | button, switch, outside-link | Waiting on work a press did not start ([0173](decisions/0173-a-button-or-switch-may-be-put-into-waiting-from-outside.md)) |
| `name`, `value` | button, switch | What is sent with the form |
| `resets` | button | Puts every field of its form back |
| `join-form` | any atom | Its controls belong to a form elsewhere |
| `send-when-full` | form | Sends when a code is complete |
| `one-track` | a stack of sliders | One track with a thumb each |
| `upright`, `marks`, `showvalue`, `bigstep` | slider | Standing, ticks at their values, the value over the thumb, a larger step |

## A small mark that stays pressed

`toggle-button` draws a star, a thumbs-down and the like. `mark: "filled"` draws the symbol's filled form while pressed, so pressed is never told by colour alone. The check refuses a use where only colour would change. Every value below is a step or a brand setting.

A star: a muted outline, filled amber when pressed, nothing behind it.

```json
{ "toggle-button": { "label": "#star", "icon": "star", "mark": "filled", "wash": "clear", "outline": "none", "icontone": "muted", "pressedtone": "data-3", "iconsize": "small", "tap": "compact", "iconalone": true } }
```

A thumbs-down: a muted outline, filled in the text colour on a soft square when pressed.

```json
{ "toggle-button": { "label": "#notUseful", "icon": "thumbs-down", "mark": "filled", "wash": "clear", "outline": "none", "icontone": "muted", "pressedwash": "muted", "iconsize": "tiny", "tap": "compact", "iconalone": true } }
```

| Setting | What it says |
|---|---|
| `icontone` | The symbol's tone while not pressed |
| `pressedtone` | The symbol's tone while pressed. Needs `mark: "filled"` and `wash: "clear"` |
| `pressedwash` | The fill while pressed, in place of the chosen fill. Not with `pressedtone` |
| `iconsize` | The symbol's size: `tiny` is 14px, `small` 16px, unless the brand says otherwise |
| `wash`, `outline: "none"` | With `mark: "filled"` they hold pressed or not. With a tick, `wash` is the fill at rest and the chosen fill stays |

The brand sets the looks: `--color-muted` (the grey symbol), `--data-3` (the amber, 3 to 1 on the page), `--wash-muted` (the soft square) and `--wash-muted-text` (the symbol on it), `--tap-compact: 24px` (the square; 24px is the least allowed), and `--toggle-hover-tint`, such as `8%`, for the light fill under a pointer. The check refuses a share that would lose the words or a symbol, on the page or in a dark area (IR505).

In a dark area (an inverse panel, a band, a stack filled with the action colour) a toggle button with `wash: "clear"` draws its words, and a symbol in a data or disabled tone, in the area's words colour. The filled shape still says pressed.

Two buttons that share one save, such as a star and a pass on one row, cannot both be held yet. What is missing is a step that runs when a raised or called action ends, whether it worked or failed.

## A date, a range of dates, or a calendar

| Need | Use |
|---|---|
| One date in a form | `date-field`. The browser's own control: a day, a month and a year typed in their own parts, and the picker the device shows |
| A date far from today, such as a birthday | `date-field`: the year is typed. A calendar with a month and a year to jump to is proposed in [0108](decisions/0108-a-calendar-jumps-to-a-month-and-a-year.md) and not built |
| A start and an end in a form | The `date-range` recipe, with the `calendar` recipe registered beside it |
| One day from days where some are closed | The `calendar` recipe |

```json
{ "date-range": {
  "startname": "arrive", "endname": "leave", "min": "2026-12-01",
  "unavailable": "@data.stay.closed",
  "label": "#stay.stay", "startlabel": "#stay.arrive", "endlabel": "#stay.leave", "open": "#stay.pickDates",
  "previouslabel": "#stay.previousMonth", "nextlabel": "#stay.nextMonth", "previousreason": "#stay.firstMonth",
  "startprompt": "#stay.pickFirst", "endprompt": "#stay.pickLast",
  "on change": { "trip.setDates": { "start": "@event.start", "end": "@event.end" } }
} }
```

`unavailable` is a list of `{ "date", "to", "reason" }`, where `to` ends a run of days. A date is its day alone, such as `2026-12-07`, with no time zone. The form sends it as it is, and the backend checks again that the days are free. To hold a `date-field` to the same list, show a `field-error` with `{ "@state.trip.day": "day-refusal", "in": "@data.stay.closed" }`. The reasoning is in [0086](decisions/0086-a-calendar-is-one-coded-grid-and-two-recipes.md).

## A dense filter panel and a wide table

- A group with a small title and no frame: `field-group` with `look: bare`. The title is the brand's small text size, so a brand with 12px small text draws it at 12px.
- A field of a set width in a row, such as a 250px filter: `maxwidth` with `fullwidth`. Without `fullwidth` a field in a row is only as wide as what it holds.
- A field with no edge, such as the box a message is written in inside a card: `text-area` with `look: bare` and a `placeholder`, in the `card` that has the edge. A small list of rows per page is a `select` with `look: bare`.
- A sign-in code in six boxes: `{ "text-field": { "name": "code", "autocomplete": "one-time-code", "digits": true, "boxes": true, "minlength": 6, "maxlength": 6, "label": "#sign.code", "invalid": "#sign.sixDigits" } }`. It is one field, so a paste and a code the phone offers land whole. For the code as it is typed, add `live-value`.
- Two short boxes side by side with only their example words: a `row` of `number-field`s with `maxwidth: tiny` (6rem) and a `placeholder`, each named by a `field-label` with `unseen`. A `text-field` takes `labelunseen`. For 32px boxes the brand sets `--field-height: 32px`; give `paddingblock: 1`, and with 14px words a `--field-border-width` of 1px.
- A button of a set width, such as a search button in a bar or a button for a chosen value: a button that opens a box, given `maxwidth`, is that wide. On a `popover` or a `dialog`, set it as `trigger.maxwidth`. The brand sets each step: `short` is 11rem (176px), `narrow` 12rem and `regular` 20rem, and a brand that sets `--max-width-regular: 16rem` has 256px. There is no width in pixels on a use. With `arrow: none` it draws no arrow and keeps the width. On a button that opens nothing, `maxwidth` is only the widest it grows: in a row it is as wide as its words.
- A search button with an icon, words and a key hint, of a set width: a `card` with `maxwidth` that holds a `row` (`narrow: keep`, `grow: second`) of an `icon`, a `button` with `cover` and `emphasis: text`, and a `key`. A press anywhere on the card, the key too, presses the button. In a `bar`, put the card in a `row` with `grow: first`, or it is only as wide as its words.

```json
{ "row": { "grow": "first", "narrow": "keep", "children": [
  { "card": { "maxwidth": "regular", "padding": 0, "paddinginline": 3, "children": [
    { "row": { "narrow": "keep", "grow": "second", "children": [
      { "icon": { "name": "search" } },
      { "button": { "label": "#search.open", "cover": true, "emphasis": "text", "align": "start" } },
      { "key": { "label": "#search.keys" } }
    ] } }
  ] } }
] } }
```

- A drawer or dialog whose title is not shown, such as a navigation drawer: `titleunseen: true`. A screen reader still says it, and it still names the window.
- One item at the end of a line, such as a close button after a few words: `row` with `push: last-end`. It takes no empty block, so nothing drops to a line of its own when the row wraps.
- A raised bar with no frame across the top of a page: `card` with `emphasis: raised`, inside a `bar` with `padding: 0` when it stays put.
- Content flush to a card's edges, such as a picture or a band of colour: `card` with `padding: 0`, which clips it to the card's corners. A `bare` card draws nothing, so it clips nothing (#373), unless it has a `shadow` step or a `react`. Round the picture itself there, with `round`.
- An outside link beside a button: give both the same `density`. With words that wrap, `align: start`; `gap` is the room before its symbol.
- A sorted plain table: `sortcolumn` and `direction` say `aria-sort` on that head. `rowheader` makes the first column head each row; `rowheadercolumn` names another column.
- A bell with a number on its corner: `button` with `icon`, `iconframe`, `badgecount` and `badgelabel`, or `trigger.icon` and `trigger.iconframe` on a `popover` or a `menu` that has the count. The count covers a quarter of the icon at most, and a screen reader hears the name, the count and its words. `badgetone` colours it. Leave room for a long count at the reading end, such as a gap in a row.
- A round icon that is a link to another site: `outside-link` with `look: button`, `icon` and `iconframe: square`. It is a circle where the brand's buttons are round, or with `round: round`. `button` takes the same two.
- An arrow that is off at the end of a pager: `button` with `icon`, `iconframe` and `disabled`. Its `reason` takes no room: it is heard with the button and shown on focus, under a pointer or on a touch press.
- A solid icon tile: `icon` with `framed` and `wash: solid` for the action colour, or `fill` for a data colour. The other washes are light tints.
- A head that explains itself: a `row` holding the head's words and a `popover` with `trigger.iconframe`, `trigger.icon` and `trigger.emphasis: text`. It opens on a press, so keys and touch reach it. A `title` attribute does not, and a `tooltip` needs a pointer or keyboard focus.
- A column of tick boxes, and a column of long names: `"widths": "fit regular rest", "cut": "2"` on the `table`. The tick boxes take only their own room. The names end in an ellipsis, and show in full in a note on hover, focus or a touch ([0118](decisions/0118-a-cut-cell-shows-its-words-when-reached.md)).
- A table with a pager that says "1-5 of 10": the `pagination-range` recipe under it. Its line is a word of your own, such as `"orders.range": "{from}-{to} of {total}"`, in every language, its ends filled by the `page-range` helper.
- A group of rows in a card that scrolls sideways on a phone: `scroll-box` with `look: bare`, `height: all` and a `contentwidth`, in a `card` with `padding: 0`. It has a name and takes focus, so the arrow keys move it. For facts in rows and columns use a `table`, which does this by itself.
- A line down between the markers of a timeline: the `timeline` recipe, or `divider` with `direction: down` under each marker, in a `stack` with `align: center`, in a `row` with `align: stretch` and `narrow: keep`.
- A muted note with a link in it: `rich-text` with `tone: muted`. The link keeps its line.
- A table the page scrolls: `stickyheads` with `pagescroll`. From 48rem of width up, the page scrolls both ways and the heads stop under a sticky `bar`. The bar stays at the top but moves sideways with the page. Under 48rem the table scrolls in its own box, so the page reflows (WCAG 1.4.10). Nothing round the table may clip or scroll.

## Test a block

1. `bun run format definition` to keep the files in the shorthand.
2. `bun run check`. Expect `Check passed: 0 errors, 0 warnings.` It reads the card, the code and the pages that use the block.
3. `bun run generate` so `generated/web/registered.ts` lists the block.
4. Look at it. Put it on a page (a composition or a page that uses it), then `bun run demo:react`. Switch brands, languages and widths in the bar.
5. `bun test`. The tests in `packages/web/test/blocks.test.ts` check that the web has code for exactly the coded blocks the definition names, and that each watches exactly the attributes its card lists. Blocks that draw need a DOM: a script in `packages/web/test/dom/` runs in its own process under happy-dom, and a `*.test.ts` beside it starts it and checks what it printed. Copy `more-blocks.test.ts` and `dom/more-blocks.dom.ts` as a pattern.
6. `bun run a11y` for anything a person can see. It must say `WCAG 2.2 AA gate passed: 0 failures`.
7. `bun run typecheck`.
8. `bun run docs`, so [the block reference](reference/blocks.md) lists it. A test fails until you do.

A registered block that rolls its own button is a mistake the check was built for. Try it: `bun run check:mistake examples/mistakes/registered-block-rolls-a-button.json`.

## Where a block's page-level wiring is

A block raises events. A page ties each event to a named action, with `"on press": "session.choosePlan"`. The contract layer carries the action out. The block never knows what happens: see [how it works](how-it-works.md#7-pressing-something-asks-for-a-named-action).
