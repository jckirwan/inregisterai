# Using it in a site

A site can use InRegisterAi in two ways. Inside this repository, the demos import the packages directly. Outside it, a site adds a **release**: one folder that holds the web runtime, every product block, the atoms' stylesheet and a command line tool. A release needs no product source, no Tailwind setup and no bun. This page covers both, and is written for the second.

## Make a release

```sh
bun run release
```

```text
Wrote InRegisterAi 0.26.0 to dist/release/ with 81 atoms.
```

The version and the number of blocks are whatever the source holds at the time. It runs `generate`, then builds. It refuses to build if the sample definition does not pass the check: `No release was made: the definition does not pass the check.` You can give another folder: `bun run release some/folder`. The version is set in `packages/web/src/release.ts`, and what each release changed is in the [changelog](../CHANGELOG.md).

What `dist/release/` holds:

| Path | What it is |
|---|---|
| `web/core.js` | The web runtime with no blocks: the page drawer, shared state, actions, the contract layer, `followRegistry`. It has no definition of its own |
| `web/blocks/<name>.js` | One file per block. Importing one registers that block (and any block it is made from) |
| `web/behaviours/<name>.js` | One file per behaviour. `web/blocks.js` imports the ones your pages use. One a page names later, as from a live definition, is loaded then and starts a moment after the page is drawn. A press made on its atom before then is held and made again once it is there ([0225](decisions/0225-a-release-loads-a-behaviour-when-a-page-uses-it.md), [0281](decisions/0281-a-press-waits-for-a-behaviour-on-its-way.md)). `web/index.js`, for a site with no list, holds the behaviours a typical page uses and loads the others the same way ([0282](decisions/0282-index-holds-the-behaviours-a-typical-page-uses.md)) |
| `web/helpers/<name>.js` | The helpers few pages use, in four files: `dates`, `groups`, `pages` and `words`. `web/blocks.js` imports the ones your pages use. One a page names later is loaded then, and the page shows its answer a moment after it is drawn ([0284](decisions/0284-the-first-load-holds-only-what-a-page-needs.md)). |
| `web/index.js` | The runtime and every block together, for a site that does not use generate's list |
| `web/server.js` | Draws a page to HTML under Node, with the same blocks and drawer |
| `web/editor.js`, `web/draw-block-worker.js` | Draws a block to HTML in a browser, for an editor that saves it with a post ([guide](wordpress.md), [0170](decisions/0170-an-editor-draws-the-blocks-it-saves.md)). The same HTML as `web/server.js`. The second file is the worker the first one starts |
| `web/draw-worker.js` | The drawing process the registry starts |
| `web/core.cjs`, `web/index.cjs`, `web/server.cjs` | The same three as CommonJS, so Jest and other tools that cannot load an ES module can `require` the release. A bundler should use the ES module files. Each is one piece, with no splitting |
| `web/core.d.ts`, `web/index.d.ts`, `web/server.d.ts`, `web/react.d.ts`, `web/types/` | Type declarations, found through `package.json`. No setup is needed. They resolve under `moduleResolution` `bundler`, `node16`, `nodenext` and `node10` |
| `web/core.d.cts`, `web/index.d.cts`, `web/server.d.cts`, `web/react.d.cts`, `web/types-cjs/` | The same declarations for a CommonJS file under `node16` or `nodenext`, which imports the `.cjs` files |
| `web/ir-atoms.css` | The atoms' stylesheet as plain CSS, in its own cascade layer, with its own reset. It holds no brand, needs no CSS framework, and touches only the atoms' own elements (see "Beside a site's own styles"). The build parses it, so a site's CSS tools can too |
| `web/blocks.css` | The same stylesheet under its name before [0066](decisions/0066-atoms-blocks-and-pages.md). It is there for one more release, so a site that loads it keeps working. Load `web/ir-atoms.css` instead |
| `web/tailwind.css` | The same look as a Tailwind v4 preset, for a site's own coded blocks. See below |
| `cli.mjs` | The tool, for plain Node 20 or later: `check`, `generate`, `find`, `format`, `serve` |
| `recipes/<name>/` | Every recipe (0062): its card, `recipe.json` and blocks, as plain files a site registers from with `registerFrom`. Pictures are left out |
| `library/` | The blocks' cards (locked), the settings every brand must set, the optional ones, the floors, the helpers, the shared list |
| `package.json`, `README.md` | The package. The README is a short guide, written by `packages/release/src/readme.ts` |

The release needs Node 20 or later, and its `package.json` says so in `engines`. The `sqlite:` store of a served registry needs Node 22.5 or later (see [the registry service](registry.md#storage)).

A site can keep the release in its own folder (say `vendor/inregister`) or install it as a package. In its own folder, a framework's compiler reads every file again. The build names no private class member `#_`, because Next.js's compiler refuses one in a class with a static field. The release test holds that, and a Next.js 15 build of a page that imports `web/core.js` from such a folder passes. Load the blocks in the browser only (for example with `import()` inside an effect), since they extend `HTMLElement`.

## From npm

The release's npm name is `@inregisterai/release`. Sites and the code `generate` writes import it as `@inregister/release`, so install it under that name, with an npm alias and an exact version:

```sh
npm install --save-exact @inregister/release@npm:@inregisterai/release@0.26.0
```

pnpm (`pnpm add --save-exact`), yarn (`yarn add --exact`) and bun (`bun add --exact`) take the same spec. It leaves this in `package.json`:

```json
"@inregister/release": "npm:@inregisterai/release@0.26.0"
```

So every import, such as `@inregister/release/core`, and every check `generate` makes about the installed package works as it does for a release kept in the site's own folder. Then point the definition at it: `"library": "../my-site/node_modules/@inregister/release/library"`.

To try a build that is not on npm, make the package yourself and install its tarball:

```sh
bun packages/release/build.ts out
cd out && npm pack
```

### Publish the package

The maintainer publishes by hand, from a real terminal (npm's two-step sign-in needs one). The version is the runtime's own, in `packages/web/src/release.ts`, so raise it there for any change a site can see. npm accepts each version once.

All three packages, their order and how to check each one landed are in [the release steps](../.claude/skills/release-and-deploy/SKILL.md). For the release alone:

1. On a clean checkout of `main`, run `bun install`, then `bun packages/release/build.ts`. It writes `packages/release/dist/`, with `LICENSE`, `NOTICE` and `THIRD-PARTY-NOTICES.txt`, and prints a size report.
2. `cd packages/release/dist`, then `npm pack --dry-run` and read the list of files.
3. `npm login`, with an account that may publish in the `@inregisterai` scope.
4. `npm publish --access public`.
5. Publish `@inregisterai/scan`, then `@inregisterai/migrate`, after it, never before: `migrate` installs the release of the version it was built with, and runs one version of the scanner.

## Start a site's definition

A site has its own definition folder. Its `inregister.json` names the release's library:

```json
{
  "name": "My site",
  "brands": ["a"],
  "defaultBrand": "a",
  "brandNames": { "a": "Calm and corporate" },
  "languages": ["en"],
  "defaultLanguage": "en",
  "rightToLeft": [],
  "targets": ["web"],
  "library": "../vendor/inregister/library"
}
```

With a library, the definition needs no `atoms/` folder and no `brands/shared.css`: the base comes with the library. It needs at least one brand file that sets every setting in `library/brands/required.json`, a `words/<language>.json` for each language, and pages. Start from the neutral brand the release carries, `library/brands/neutral.css`, which sets them all with the reader's own fonts and plain greys, or copy a sample brand (`definition/brands/a.css`). The check says which settings a brand is missing (IR508).

Then run the tool:

```sh
node vendor/inregister/cli.mjs check definition
node vendor/inregister/cli.mjs generate definition src/inregister
node vendor/inregister/cli.mjs find "download link"
node vendor/inregister/cli.mjs format definition --check
```

```text
Check passed: 0 errors, 0 warnings.
Wrote 17 files to src/inregister/
  web/brands.css
  web/definition.json
  ...
outside-link  (atom, coded)
  Goes to an address on another site, or gets a file. It can look like a link or like a button.
  also called: external-link, download-link, link-button
  drawn by:    web
...
All 1 files are already in the shorthand.
```

`generate` writes, among others, `web/brands.css` (every brand), `web/definition.json`, `web/blocks.js` (imports only the blocks and behaviours your pages use) and `contract/client.ts`. Do not edit them. The full list is in [the definition format](definition-format.md#generated-files).

They are not the site's code, so keep its linter off them, or a build that lints (`next build`) may fail on style rules. In a flat config (`eslint.config.js`) add `{ ignores: ["src/inregister/web/**", "src/inregister/contract/**"] },` to the list. In `.eslintrc.json` add `"ignorePatterns": ["src/inregister/web/", "src/inregister/contract/"]`.

### Where font and picture files land

The stylesheet and the pages ask for each registered font and picture at `/assets/files/<sha256>.<type>`. `generate` writes the files to `web/assets/files/` in its output. A site whose server serves one folder as it stands, such as a Next.js site's `public/`, names that folder with `--files`, and each file is written there too, under `assets/files/`, with no copy step of its own:

```sh
node vendor/inregister/cli.mjs generate definition src/inregister --files public
```

A registry run on your own machine takes the same option, so each accepted change writes them there too:

```sh
node vendor/inregister/cli.mjs serve definition --out src/inregister --files public
```

A site that follows a registry (`INREGISTER_URL`) may skip this: the addresses then point at the registry, which serves the same files.

### Point library at a release in your own folder

A page must have one copy of the runtime. Each block file registers its block with the runtime in its own copy of the release, and the page draws with the copy the app imports the core from. If the blocks come from one copy and the core from another, every block registers with a runtime the page never uses, and nothing draws.

This is easy to do by accident: `library` points at a release in the site's folder (`vendor/inregister`), and the app imports `@inregister/release/core` from a copy installed in `node_modules`. So `generate` looks for the package from the folder it writes to, the way a bundler does, and picks the copy for you:

| What `generate` finds | What `web/blocks.js` imports |
|---|---|
| The package is installed, and it is the same folder as the library (installed with `"@inregister/release": "file:./vendor/inregister"`, which links to it) | Each block by the package's name, `@inregister/release/blocks/<name>`. One copy |
| The package is installed as a separate copy of the same version | Each block by the package's name, so it reaches the copy the app's `@inregister/release/core` reaches. One copy |
| The package is installed at another version | Nothing. `generate` refuses and writes no file, because the cards in the library are not the ones that copy's blocks were made with |
| The package is not installed | Each block from the library's own folder. Import the core from that folder too (`vendor/inregister/web/core.js`); the first lines of `blocks.js` say which path |

The refusal names both copies and both fixes:

```text
The library in inregister.json is release 0.6.0 at vendor/inregister, but the app imports @inregister/release 0.7.0 from node_modules/@inregister/release.
These are two copies of the runtime. The blocks would register with one and the page would draw with the other, so no block would draw.
Fix it in one of two ways:
  - point "library" at the installed copy: "library": "../node_modules/@inregister/release/library"
  - or install the folder the library is in as the package, so there is one copy: "@inregister/release": "file:./vendor/inregister" in package.json, then install again.
See "Point library at a release in your own folder" in docs/using-in-a-site.md.
Nothing was written.
```

The simplest setup is one folder used both ways: keep the release in `vendor/inregister`, add `"@inregister/release": "file:./vendor/inregister"` to the site's `package.json`, set `"library": "../vendor/inregister/library"`, and import the core as `@inregister/release/core`.

If two copies still end up on a page (a hand-written import, a bundler alias), the first block that registers with the second copy says so once in the browser console: `InRegisterAi: the block "heading" registered with a second copy of the InRegisterAi runtime.`, followed by the same fix. After an upgrade, a stale build cache is a common cause: delete `.next`, `node_modules/.cache` or `node_modules/.vite` and start again.

## The blocks in plain HTML

A block is a custom element named `ir-<name>`. It reads its settings and words from attributes:

```html
<ir-card>
  <ir-stack>
    <ir-heading rank="3" text="Newsletter"></ir-heading>
    <ir-row grow="first">
      <ir-text-field name="email" kind="email" label="Email"></ir-text-field>
      <ir-button label="Subscribe"></ir-button>
    </ir-row>
  </ir-stack>
</ir-card>
```

Every block's attributes are listed in [blocks](reference/blocks.md): each setting and each word is an attribute of the same name, and each event is a DOM event of that name that bubbles. A yes or no setting is written `true` or `false`.

Load the stylesheets, then the runtime, then define the blocks you loaded. A brand is chosen by `data-brand` on any element. A page that sets none gets the default brand.

```html
<link rel="stylesheet" href="/vendor/inregister/web/ir-atoms.css">
<link rel="stylesheet" href="/src/inregister/web/brands.css">

<body data-brand="a">
  <ir-button label="Subscribe"></ir-button>

  <script type="module">
    import * as ir from '/vendor/inregister/web/core.js';
    import '/vendor/inregister/web/blocks/button.js';

    // Importing a block file registers the block. This defines each registered block as an element.
    ir.defineBlocks();
  </script>
</body>
```

This was run against a release under Node with a DOM, and gave a real `<button>` inside `<ir-button>` with the words from `label`. Load only the blocks you use: that is what the per-block files are for.

Behaviours have files of their own too. Where you draw a page without generate's `web/blocks.js`, import the ones it uses beside the blocks, such as `web/behaviours/disclose.js`, so they work the moment it is drawn. One you leave out is loaded when the page first names it.

### Beside a site's own styles

A site may use no CSS framework, Tailwind 3, Tailwind 4 with its own theme, or another tool. `web/ir-atoms.css` works the same in all of them ([0016](decisions/0016-html-first-and-agnostic.md)). It is plain CSS: it is built with Tailwind v4, but a site needs no Tailwind to use it.

What it does:

- **It sits in its own cascade layer, `inregister`.** So does the part of the brand stylesheet that a block's element carries (the scale step classes, such as `ir-gap-4`, and the icon set and picture classes).
- **It touches only the blocks.** Every rule matches only the atoms' own elements, which mark themselves with `data-ir-atom` when they go on the page, the element a page is drawn into (`[data-ir-page]`), and what is inside those. Its rules never reach a site's element: a site's `<div class="flex hidden">` is left exactly as the site's own CSS draws it.
- **A site's own tools find no class name of the blocks.** Every utility a block writes has `ir:` in front (`ir:flex`, `ir:md:grid-cols-2`), and every other class a block carries starts with `ir-` (`ir-gap-4`). A site whose Tailwind reads the blocks' files, because its content globs cover `web/blocks.js` or the release's `web/blocks/*.js`, finds no name it knows, so it makes no rule of its own for a block. Without this a site's `.grid-cols-1`, in no layer, beat the blocks' `md:` columns and stacked them at every width ([0045](decisions/0045-block-utilities-carry-the-ir-prefix.md)).
- **It brings its own reset.** Tailwind's reset is built in and kept to the blocks, so a block does not lean on a site's reset, and does not care whether there is one. The reset's settings for a whole page (the font, the line height) go on the outermost block, not on the site's `html`.
- **A site's reset or utilities cannot undo it.** A site's styles are mostly in no layer, and a style in no layer beats every layered one. So the blocks' declarations are `!important`, which in a layer beats any style in no layer. Custom properties are never important, and neither are the few properties a block's code or animation sets on an element (listed in `packages/generate/src/layer.ts`), which no common reset touches.
- **Tailwind's own names are renamed.** Its custom properties (`--tw-shadow`) are `--ir_shadow`, and its animations (`spin`, `pulse`) are `ir-tw-spin` and `ir-tw-pulse`, so a site's own Tailwind and the blocks never share a value. Where a block moves, turns or scales an element, `transform` is set to none there, because Tailwind 3 moves with `transform` and a site's `rotate-180` would otherwise turn it twice.

What it does not touch: any element outside the blocks, the site's `html` and `body`, and the site's own custom properties. The one rule that reaches outside is `html[style*='--ir-bar-']`, which sets scroll padding from the blocks' own settings only on a page that has a sticky bar.

Load `ir-atoms.css`, then the brand stylesheet `generate` wrote. Both write into the `inregister` layer, and the brand's classes must come second. Where the site's own stylesheet goes does not matter.

`bun run frameworks` proves this in Chromium, on every pull request. It draws the same two pages on four host pages: no CSS at all, a real Tailwind 3 build with its reset on, a real Tailwind 4 build with a theme of its own (other spacing, fonts, colours and breakpoints), and modern-normalize. Both Tailwind hosts read the blocks' bundled code the way a site's content globs do, and have breakpoints of their own. Every host page also has its own elements: one with `class="flex hidden"` and one with each class name `ir-atoms.css` has. The blocks' every computed property is the same on all four hosts, every class a block puts on an element starts with `ir:` or `ir-`, every heading with `size: display` draws at the brand's display size, and the host's elements are the same with and without `ir-atoms.css`. With the scope taken off, the host's elements change, so the check can see a clash. `bun test` also has a stock Tailwind 3 and a stock Tailwind 4 read the blocks' code and `ir-atoms.css`, and holds that neither makes a rule for any class name the blocks use (`packages/release/test/host-utilities.test.ts`).

### What it costs a large page

The rules are written so a browser passes over them on a site's own elements ([0076](decisions/0076-the-stylesheet-asks-for-one-mark-above-an-element.md)). `bun run sheet-cost` times a full style recalculation in Chromium of a page of about 19,000 elements, with the stylesheet and without, and fails when the ratio passes its limit.

### Content another company's script draws

The reset reaches everything inside an atom and inside a drawn page, so it also reaches what another company's script draws there, such as a sign-in button. A site's own atom keeps it off by putting `data-ir-no-reset` on the element it gives to the script:

```ts
const holder = document.createElement('div');
holder.setAttribute('data-ir-no-reset', '');
this.replaceChildren(holder);
otherCompany.renderButton(holder);
```

Nothing inside that element gets the reset, so its own styles apply as they would on a bare page. The element itself is still the atom's. Put no atom inside it, since an atom there loses the reset too. Text settings such as the font and the colour are still inherited from above; set them on the element if the script reads them. This works with the release's `ir-atoms.css` and the registry's stylesheet.

A site's own coded blocks do not mark themselves, so the release's stylesheet reaches one only where it sits inside an atom or a drawn page. Their classes come from the site's own build with the preset, below.

A bundled app does the same in two lines, with every block: `import { defineBlocks } from "@inregister/release"`, then `defineBlocks()`. Call it in the browser only, after the blocks are imported. A page drawn with `drawPage` or `ir-page` defines them itself. Inside this repository the demos call `defineBlocks()` from `@inregister/web`, which defines everything `generate` registered.

## Drawing pages

A page drawn inside your site's own layout says `"frame": "plain"` on its card: no page padding, no least height and no surface fill. Without it the page takes the whole window's height inside your layout. See [the definition format](definition-format.md) for `frame` and `backdrop`.

A page is described as data. The runtime draws it. There are two ways.

**The `ir-page` element.** Register it with `definePage()`, then place it in the document:

```js
const [ir] = await Promise.all([
  import('/vendor/inregister/web/core.js'),
  import('/src/inregister/web/blocks.js'), // the blocks your pages use, written by generate
]);
const definition = await (await fetch('/src/inregister/web/definition.json')).json();

ir.useDefinition(definition);
ir.definePage();

const page = document.createElement('ir-page');
page.setAttribute('page', 'home-page');   // or route="/"
page.setAttribute('lang', 'en');
page.contract = ir.createContractLayer({
  state: definition.contract.state,
  actions: definition.contract.actions,
  calls: definition.contract.calls,
  constraints: definition.contract.constraints, // what an action's inputs must be
  plan: definition.plan,
});
document.body.append(page);
```

`ir-page` takes the attributes `page` or `route`, `lang` and `region`. `region`, such as `NZ`, is the reader's: dates, money and numbers are written for it, and the definition's [default region](definition-format.md#regions) is used when it is left out. Change `lang` and the words change in place to another language's, and `dir` follows. Nothing else is drawn again. Its properties are `contract`, `data`, `content` (for a page whose content comes from a content system, checked against the page's shape) and `definition`. It raises `ir-action` for each action a block asks for.

**The functions.** `renderPage(target, options)` draws into an element. `drawPage(target, options)` does the same and returns a handle with `update(state)`, so new shared state reaches only the places that read it. The options are `page` or `route`, `language`, `region`, `content`, `data`, `state`, `onAction` and `definition`. The React demo does this in `apps/react-demo/src/PageView.tsx`:

```tsx
const drawn = drawPage(element, { definition, route, language, data, state, inSteps: true, onAction: request => runAction(dispatch, request) });
// later, when shared state changes:
drawn.update(nextState);
```

Give it `inSteps: true` in a browser. A long page then shows its first screen first, and a page a server drew wakes its atoms a few at a time, so a slow phone is not held still. The element has `data-ir-drawing` until the page is whole. The handle works from the start: what you tell it before then is what the page is drawn with. Without `inSteps` the whole page is drawn, and every atom woken, before `drawPage` returns.

A slow phone also spends time making a script ready, each function on its first call, and a page that wakes calls most of them at once. Put the comment `//# allFunctionsCalledOnLoad` on the first line of the built script that holds the atoms, and Chrome makes it all ready as it downloads. Add it after the script is made small, since that takes comments out. On this project's own atoms page the longest stop went from 222 to 163 ms, for 1 to 2 MB more memory. Other browsers pass over it.

`onAction` hands back what `layer.run(request)` answers. The button waits for it, and the steps after the action run only when the answer says `done`. If your own function wraps `layer.run`, return its answer: with nothing returned, the page cannot tell that a save failed, and a star stays pressed. A promise that throws also stops the steps. `ir-page` does this for you, so a Vue or Svelte site that draws with it needs nothing.

A host that loads its own data gives the handle each answer with the state from when it asked, `drawn.loaded(data, status, state)`. An answer asked before the signed-in visitor left is then dropped, not shown to the next person.

Links between pages are real `<a href>` elements, so addresses, reloads and the back button work. `clickedRoute(definition, event)` tells you, for a click, which route to change to without a full reload.

**Focus follows a move.** When you show another page in the same `ir-page`, or call `drawPage` for another page on the same element, focus goes to the new page's title, so a screen reader says where the person now is and Tab starts there ([0156](decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md)). It moves only when focus was on a link, on something that went with the old page, or nowhere, so a person typing in your own search box stays there. Nothing scrolls: that stays your router's. If you make a new element for each page, move focus yourself.

**A link in a drawer or a dialog** goes where it says and closes it, so a site writes a link in one place and needs no code to close anything. Back then returns to the page the drawer was opened from, one step. Your router only has to move as usual. A link in a `menu` or `popover` closes that too.

## Pages made of parts

A page can be made of parts built apart: micro-frontends, islands, a widget dropped into a host page. Every copy of the atoms' stylesheet uses the same class names in the same layer, so a part that builds the atoms' CSS into its own bundle decides how every block on the page looks, by loading last. So a page has **one atoms stylesheet, of one release**, the way it has one runtime ([0051](decisions/0051-several-parts-on-one-page.md)).

**Install it once.** Each part mounts with `mountPart`. The first one installs the release's `web/ir-atoms.css` (and the site's `brands.css`) as one `CSSStyleSheet`, shared through the global object; every other part, and every shadow root, gets the same object. It is installed before the part draws, so no block is ever shown without it.

```js
import * as ir from '/vendor/inregister/web/core.js';
import blocksCss from '/vendor/inregister/web/ir-atoms.css?raw';  // or fetch it, or let the bundler give you the text
import brandsCss from '/src/inregister/web/brands.css?raw';

const part = ir.mountPart(document.querySelector('#newsletter'), {
  css: blocksCss,
  brands: brandsCss,
  draw: (root, signal) => {
    ir.renderPage(root, { page: 'newsletter-page', language: 'en' });
    // Listeners the part adds take `signal`, so they go when the part does.
  },
});

// When the part leaves the page:
part.dispose();  // safe to call twice; the shared sheet stays while any other part uses it
```

A part that mounts after the first can leave out `css`: it gets the sheet already installed. So can a page that links `ir-atoms.css` in its head itself; mark that link with `data-ir-stylesheet` (and the brand stylesheet's with `data-ir-brands`) and the runtime reads it from there. Do one or the other: a sheet handed in beside a linked copy is two copies, and is refused like any other. `css` and `brands` may also be promises: the part waits for them, and a part disposed while it waits draws nothing. `mountPart` refuses a host that already holds a part; dispose that one first. `installBlocksStylesheet({ root, css, brands })` is the same install on its own, for a page that draws without `mountPart`; it returns its disposer.

**A second copy is refused.** The sheet carries its release (`--ir-release: "0.26.0"`), and the brand stylesheet a fingerprint of the definition it came from (`--ir-brands`). When a block first meets the page, and on every install, the runtime looks at the page's sheets. A second copy of the blocks or brand stylesheet, a atoms stylesheet of another release than the runtime, or a second runtime of another release:

- in development and in CI (the bundler's `process.env.NODE_ENV` is anything but `production`), throws a plain message with the fix, so the build or the test run fails;
- in production, only warns, once, in the console, naming both releases. It leaves the second copy alone, so a live part never goes blank: a copy from a newer release may hold classes the shared one lacks. Fix the warning; until then the copy loaded last may still change how blocks look.

Pass `mode: 'development'` or `'production'` to `mountPart` or `installBlocksStylesheet` to choose. A `<style>` a page fills with the registry's newer brand stylesheet while it follows the registry live is the same sheet, not a second one: mark it `data-ir-live`, as the React demo does in `apps/react-demo/src/live.ts`. The messages and their fixes are in [troubleshooting](troubleshooting.md#a-page-made-of-parts).

**Every part moves to a new release together.** The release's `web/manifest.json` names the script and the sheet as one pair, each with its hash and a copy named by it (`web/blocks.<hash>.css`, `web/index.<hash>.js`), so a site that serves them with a long cache never pairs an old sheet with a new runtime. Two parts that need two brands choose them with `data-brand` on their own root, never with a second brand stylesheet.

### A part in its own shadow root

When a part must not touch its host page, or take anything from it, give it `shadow: true`:

```js
const part = ir.mountPart(host, { shadow: true, css: blocksCss, brands: brandsCss, draw: root => ir.renderPage(root, { page: 'newsletter-page' }) });
```

The part draws inside a shadow root on `host`, which adopts the same shared sheet object as every other part. What crosses the boundary is handled for you:

- **The brand.** The part's brand is `data-brand` on the host. A host with none takes the page's `data-brand` from `html`, kept in step, and the default brand when the page has none either. A part may carry its own brand. There is no dark-mode attribute to copy: a dark look is a brand of its own, and `prefers-color-scheme` reaches into a shadow root as it is.
- **Rules anchored on the document.** `:root`, `html`, `body` and `[data-brand]` never match inside a shadow root, so each has a `:host` twin, from a closed list. The release build fails on any other document anchor in the sheet (`packages/generate/src/anchors.ts`).
- **`@property` and `@font-face`.** A shadow root does not take these from its own sheets, and Tailwind's transforms, rings, shadows and gradients read registered properties. The runtime puts them on the document once, in a small sheet of their own, while any shadow-root part lives.

`bun run frameworks` holds this in Chromium: a part in a shadow root, with and without `data-brand` on its host, draws every block box as it is on the page. `bun run a11y part` audits every sample page drawn inside a shadow-root part, in every brand, language and width, and must find an image with no text planted inside a part.

What does not cross: a page's own CSS, its focus styles and its print rules that name the part's insides. The part's look comes from brand settings only, which is the rule anyway.

### A part in a page's definition

A page or composition marks a part with `"part": true` on a node. The page drawer then draws what that node draws inside a shadow root on an element of its own (`<div data-ir-part>`, which takes no room), adopting the installed sheets. Where no sheet is installed and the page links none, as on a server, the part is drawn in the light DOM, under the page's own sheet.

A part boundary sits only at the root of a whole part. The check refuses one inside a block that owns what it holds (a list, a term list, a table, a form, a field group, tabs and the other `stable` and `keyed` blocks), and a field reference (a label, hint or error and its field) across a part's edge (IR141). Those are the reasons a shadow root per block was rejected ([0022](decisions/0022-blocks-and-frameworks-that-own-the-dom.md)).

## In React

React keeps what it is good at here: the frame of the app, the store and fetching data. The page itself is drawn by the shared renderer into an element you give it. See `apps/react-demo/src/PageView.tsx` for the whole component: it asks for the page's data, waits until every answer has arrived, calls `drawPage`, and hands new shared state to `drawn.update`. It writes `lang` and `dir` on `<html>` only when they change: the same `lang` written again has the browser style the whole page anew.

The demo's build also draws its pages ahead, so they show before any script has run. `apps/react-demo/draw-pages.tsx` runs the same React app with no browser, with each page drawn by `renderPageToHtml` inside it, and `main.tsx` waits for `stylesReady()` and then hydrates.

React 19 passes properties to custom elements, so a block can be used as an element in JSX too. React does not draw the blocks.

`generate` writes `web/jsx.d.ts`, worked out from the cards, so `<ir-button label="Save" onpress={...}>` type-checks, with each block's settings, words and events. Include it in the app's `tsconfig.json` (`"include": ["src", "src/inregister/web/jsx.d.ts"]`). A boolean setting is the string `"true"` or `"false"`, because that is what a block reads. An event is `on` plus its name in lower case, the way React 19 listens to a custom element. The file adds to `react`'s own `JSX.IntrinsicElements`, so `react` must be installed. It works with `@types/react` 17, 18 (18.2.7 or later) and 19: 19 reads `React.JSX`, older types read the global `JSX`, and the file fills both without hiding one behind the other. One limit: on the types of React 17 with `"jsx": "preserve"` or `"react"`, a component's `defaultProps` no longer make its props optional. `"react-jsx"` has no such limit.

### Jest and other CommonJS tools

The release has CommonJS files and types, so `import { drawPage } from '@inregister/release'` works in Jest with no transform. Jest's `jsdom` environment gives it the DOM the blocks need. Types resolve from the `types` field, and a TypeScript setup that reads `exports` conditions finds the same declarations for both `import` and `require`.

### Classes in a site's own coded blocks

A site's own atom is written, registered and styled as [its example](blocks-guide.md#a-sites-own-atom-from-card-to-page) shows.

`web/ir-atoms.css` holds only the classes the product's own blocks use, so it cannot know a class a site's own block writes. Put the preset in the site's Tailwind v4 stylesheet and Tailwind builds the rest:

```css
@import "tailwindcss";
@import "@inregister/release/tailwind.css";
@source "./src/blocks";   /* where the site's coded blocks are */
```

On a site with no Tailwind, a class the release has no rule for draws nothing, and `generate` names each one: see [a site's own atom](blocks-guide.md#its-look-on-a-site-built-on-a-release).

The preset is the product's own theme: `bg-ir-surface`, `gap-ir-4`, `rounded-ir-card` and the rest. A site's own block writes them as they are, with no `ir:` in front: the site's own Tailwind builds them, so there is no second Tailwind to meet. The product's blocks write the same names with `ir:` in front (`ir:gap-ir-4`), and the preset has no prefix, so the site's Tailwind makes no rule for those. Each one reads a brand setting, such as `var(--space-4)`, so a site's blocks still take every look from the brand and a colour or a size is never typed into a block. The preset works under a prefix of your own too: with `@import "tailwindcss" prefix(site);` the same classes are written `site:gap-ir-4`. It is preferred over copying classes into the brand stylesheet, which would make `generate` carry a Tailwind compiler.

## The backend contract client

Pages reach the backend only through the contract layer. `generate` writes a typed client from `contract/calls.json`:

```ts
import { createClient } from './src/inregister/contract/client.ts';
import { createContractLayer } from '/vendor/inregister/web/core.js';

const layer = createContractLayer({
  client: createClient({ baseUrl: '' }),
  state: definition.contract.state,
  actions: definition.contract.actions,
  calls: definition.contract.calls,
  constraints: definition.contract.constraints,
  plan: definition.plan,
});
```

- A long page is drawn in steps: its first screen at once, the rest just after the browser has painted. `<ir-page>` has `data-ir-drawing` until it is whole, so a test that reads the page waits for that to go. A page reached by Back, a reload or a `#name` is drawn whole. `drawPage` does the same when given `inSteps: true` ([0121](decisions/0121-a-long-page-is-drawn-in-steps.md)). Over a page a server drew, both wake the atoms a few at a time and then take the page over in one go, with the same mark until they have ([0147](decisions/0147-a-served-page-wakes-a-few-atoms-at-a-time.md)). Fields and windows wake last, so what a person typed or opened stays.
- Owners of state activate just in time. Give the layer `plan: definition.plan` and `modules` from `generated/web/owners.ts`, and `<ir-page>` calls `enter(page)` for you: the page's `activates` owners join the store, and its `warms` owners' code is downloaded at idle. Without a plan every owner is active from the start, with a warning. `layer.ask(name)` only reads and answers `ready`, `pending`, `absent` or `error`; `layer.need(name, why)` activates, and only from an event or an effect, never while drawing (the layer refuses it and reports it). `layer.onReport(listener)` hears each activation, and each one leaves a `performance` measure named `ir:activate:<owner>`. An owner that fails to activate answers `error`, and the next `need`, `enter` or `run` tries again, at most once every two seconds.
- A cold call waits in one slot for each action. `layer.run({ action, args, signal })` on an action whose owner is not active yet starts the activation and waits. A newer run of the same action takes the slot, and the older answers `superseded` at once, so a double click sends one call. If the owner's `wait` passes first, the answer is `timeout` (with how long it waited): the activation carries on, but that call is never sent. If the activation fails, the answer is `error` with the reason. `signal.abort()` before the call is sent answers `withdrawn`; after it is sent the signal goes to the client's `fetch`. Listeners of `onOutcome` hear `pending` while the call waits. Each `superseded`, `timeout` and `withdrawn` also leaves a `call` report.
- `createContractLayer` options: `client` (leave it out for an app with no backend calls), `state`, `actions`, `calls`, `constraints` (`definition.contract.constraints`: without it no `must` is judged, and the layer says so), `plan`, `modules`, `chunks` and `keepAs`, the start of the names kept state is stored under, so two sites on one address do not mix. It defaults to `inregister`.
- Make one layer for a page and share it. Each layer has a cache of its own, so two of them send a call twice when both ask for it. The console says so once. If you make another in place of the first, call `close()` on the first. Two that are meant to be apart each take their own `keepAs`.
- The layer has `state` (a store), `load(page)` to fetch the data a page lists, `run(request)` to carry out a named action, `onOutcome(listener)` to hear what became of each action, and `close()`. An action that was not done is never silent: it is also said on the console, and an `invalid` outcome names the `field`. A field the call needs must be filled on the page unless the action's `args` give it, and an empty string given there is sent.
- The client fills `{blanks}` in a call's path, sends the rest of a GET, HEAD or DELETE as a query string, and throws an `ApiError` with `.status` when the backend says no. With no calls at all, the generated client still type-checks.
- A success with no body, such as a 204, is an empty answer, `{}`.
- Settings and secrets are given to `createClient`, by the names the contract uses: `createClient({ baseUrl: '', settings: { 'cms.url': '...', 'cms.space': '...' }, secrets: { 'cms.token': process.env.CMS_TOKEN } })`. `SettingName` and `SecretName` in `client.ts` list them. A secret goes only in a header and is never written in the definition or sent to the registry. A missing one fails the call, naming it and never its value. A secret given to a client that runs in the browser is seen by every visitor, so give the browser only a token meant to be public (a read-only delivery token), and keep the others for drawing on the server.
- A map's code is given to the layer by name: `createContractLayer({ ..., maps: definition.contract.maps, mappers: { 'posts.cards': toCards } })`, or `layer.registerMap('posts.cards', toCards)` later. `load(page)` turns each answer with its page's map, and `layer.map(name, answer)` does it by hand. What a map gives is checked against its `shape`, and the same answer gives the same object back. Registering a name again keeps the first code.
- An owner's code is its own file. `generate` writes each owner's web code, as plain JavaScript with nothing bundled in, to `web/owners/<name>.js`, and `web/owners.ts` names that address in `chunks` (`/owners/<name>.js`) and imports the same address when the owner activates. A site serves the folder at `/owners/` (the demos copy it into their build), and the registry serves `GET /owners/<name>.js` for anyone, with CORS. An owner's code file must import nothing relative, because it stands alone at its address (the check refuses it, IR631). A page that lists an owner in `warms` gets a `<link rel="modulepreload">` for it from the server (`ownerHeadTags`, in `web/server.js`), and in the browser the layer adds the same link at idle if the server did not. A modulepreload downloads the file and runs nothing, so the owner is still not active. Activating it later imports the same address, which the browser already has.
- The registry serves the plan as the live key `plan` (and `generate` writes `web/plan.json`, the same text). `followDefinition` hands it to you with the contract, for `layer.setContract` ([app state that changes live](#app-state-that-changes-live)). A site that follows only the plan, with `followRegistry`, hands each new one to `layer.setPlan(plan)`, so a change to tiers or to what a page activates reaches open pages without a new build. Owners already active stay active. With `setPlan` alone, an owner's code, slices and actions still come from the build. A name a newer plan gives that the site was not built with answers `absent`, never `ready`, and the console says once for each owner that the site needs a build to hold it.
- One cache holds every backend answer, in the core. `layer.query(call, input)` gives a handle, `layer.invalidate([calls])` marks answers old, and an action's `invalidates` does the same once it has worked. A call may set `fresh` (seconds an answer counts as new, default 30) and `wait` (milliseconds before it is given up, default 10000). A question has one request on its way, whoever asks: a page, a component, `refetch`, or an action whose call only reads (a `GET`, or `"reads": true`). An action that writes is sent each time it runs. A read is stopped when nobody can use its answer: past its `wait`, when the visitor changes, or when the cache lets it go. An answer is checked against what the call returns before it is kept. A failed call backs off: it is not asked again until its snapshot's `retryAt` (1 second after the first failure, doubling each time, at most 1 minute), however many components subscribe or call `refetch`. While someone listens it is tried again by itself then. `failures` says how many in a row have failed, so a page can say when it will try again.
- React reads it through `@inregister/release/react` (file `web/react.js`; inside this repository, `@inregister/web/react`): `ContractProvider`, `useQuery`, `useQueries` and `useName`. It uses the site's own React. For a page from the definition drawn inside React, use `usePageData(page)`: it gives `data`, `status` and `state`, asks a call again when the state its input reads changes, and keeps what is shown until the newest answer is in, as `ir-page` does. `useQuery` is for your own components: it keeps one subscription per call and input, however often the component draws and however its input object is made. Upgrading from the Redux Toolkit client: `generate` no longer writes `contract/rtk.ts`, so take `"rtk": true` out of `inregister.json` (the check warns, IR629), swap `contractApi.useXQuery()` for `useQuery("x.call")`, and run actions with `layer.run`.
- The backend can say a call's data changed. Give the call `"changes": { "by": ["teamId"], "version": "version" }` (`by` is the fields of what it takes that pick out an entry, and `[]` means all of it; `version` is the field of its answer that holds the version), set `INREGISTER_BACKEND_KEY` on the registry, and have the backend send `POST /changed` with `Authorization: Bearer <key>` and `{ "changes": [ { "call": "team.list", "where": { "teamId": "t-42" }, "version": 18 } ] }`. It never sends data. The key does this one thing: the write key and sign-ins are refused here, a request with an `Origin` (any page) is refused, and a message is at most 8 KB and 50 items, 120 messages a minute. The registry turns `where` into a hash (`entryHash`), and `/live` carries a count and a tag on `changed:<call>:<hash>` only to sites that already hold that entry, and on `changed:<call>` for "all of it". Pass `follow` to `createContractLayer` (the demo uses `followKey`, built on `followRegistry`'s `subscribe`) and call `layer.catchUp()` when the connection returns, because a signal may have been missed. A site holding more than 16 entries of one call follows `changed:<call>:any` for those past the 16, which every signal for that call also goes on. That key never says which entry changed, since anyone may follow it. Hashes are not secrets: someone who can guess an input can subscribe to its hash and learn only that it changed, so `by` should name fields that are not private. Each registry salts its hashes with its own `salt`, which `/live` gives with the `plan` key, so a hash means nothing on another registry and cannot be worked out ahead of time. A registry makes a new salt each time it starts (unless given `signalSalt`); `layer.setContract` (or `setPlan`) takes the new one and follows each entry again. The registry keeps the signal count of at most 10000 keys: past that, the oldest count of a key no site follows is let go.
  - Every signal says which version the data now has. A page whose answer already has that version does not ask again. A signal without one is refused.
    - A version is a whole number from 0 to 9007199254740991, sent as a number and not as text. Anything else is refused. With a `where` it is the version of that entry, the number its answer gives. Without one it is the version of the whole call, and must be greater than any version an entry of the call had before. One count for every change, shared by all the entries, does both.
    - `/live` carries `<count>:<tag>` on the key. The tag is a hash of the registry's salt, the key and the version. The registry does not log or send the version itself. A site on a release from before versions asks each time. [The registry's guide](registry.md#the-backends-change-signals) has each key and its value.
    - A version only grows. Give every change a greater one than the last, and never use one twice: a page takes the same version to mean the same data. A time in milliseconds does only if two changes can never share it.
    - Send the signal after the change can be read. The registry joins signals for one key that come within 250 ms into one, with the greatest version. One that comes late with a lower version is old news, and is not sent on. So never start the numbers again: if you must, as after a backup is put back, start the registry again too.
    - A version is not a secret. The salt is public, so someone who can guess the entry's input can also try likely versions until the tag matches, and a count or a time is quick to find. Put nothing private in it.
- A page can tell by the version that it has a change already ([0148](decisions/0148-one-question-has-one-request-on-its-way.md)). So an action and the signal for its change are one request, whichever comes first. Three things are needed:
  - **The call says where its version is.** `"changes": { "by": ["teamId"], "version": "version" }` names a whole number at the top of what the call `returns` (IR687, IR689), the same number the backend sends with `POST /changed`.
  - **The action says which version its change made.** `"team.add": { "call": "team.add", "invalidates": ["team.list"], "version": "version" }` names a number, or a list of numbers, at the top of what its call `returns` (IR688). An action needs it when its call writes and its `invalidates` names a call with `changes`. When a write changes several entries, the backend answers with a list that has the version of every one of them. One left out may be shown old until its own signal comes. The write gives the versions of its own change, not later ones it happens to read.
  - **`follow` hands the key's new value on.** `followKey` does: `onSignal(value)`. With no value the page asks at every signal, and the console says so once.
- The page asks when it cannot tell. One case stays: an entry past the 16 is asked once more when the signal comes after the action's own answer. Its key does not say which entry changed, so that nobody can watch single entries.
- Shared state can be kept as long as the page (the default), the tab, or the browser, and can be shared across tabs. That is set per slice in `contract/state.json`.

The check compares the contract with the backend's own description in `contract/backend.json`, so a renamed backend field is found before it ships.

### Your own way of calling a backend

A site that already calls its backend with Redux Toolkit, GraphQL or its own functions can keep doing so. It registers that way as a **connector**: a function that is given one call and gives back the parsed answer.

```ts
import type { Connector } from '@inregister/release/core';

const viaOurFunctions: Connector = async ({ method, url, headers, body, signal }) => ourRequest(url, { method, headers, body, signal });

createClient({
  baseUrl: '',
  connector: viaOurFunctions, // the app's own backend
  connectors: { shop: shopConnector }, // other APIs, by their name in contract/apis.json
  settings: { 'shop.url': 'https://shop.example/graphql' },
});
```

- Give either, both or neither. A call whose API has no connector is sent with `fetch`, as before, so a site can move over one API at a time.
- A connector is also given the call's `name` and its whole `input`, so a GraphQL one picks its document by the name and sends the input as variables.
- It keeps no answer. The contract layer has the one cache, so turn the tool's own cache off.
- It throws a refusal as an error with a numeric `status`, and stops its request when `signal` is aborted. The client turns the refusal into the same `ApiError`, with what was thrown as `.cause`, so `onOutcome` can read the rest of it, such as which fields were wrong.
- An API whose token the gateway adds takes no connector here. Its connector goes to your own gateway, which hands it a `send` to use in place of `fetch`:

```ts
createGateway({
  ...options,
  connectors: { shop: send => async ({ name, input, signal }) => askGraphql(send, name, input, signal) },
});
```

- `send` adds the token, so the connector never holds one. It sends nothing more once the visitor has signed out. It goes only to the API's own address, with the call's own method (`GET` or `POST` for a call that names only its API), and it stops working when the call ends. For a `site-token` API it sends only `GET`, so a GraphQL service must answer reads by `GET`. The connector is made anew for each call, so make the tool's client inside it.
- The registry's own gateway takes no connectors. Mount your own for these calls.
- Ready connectors are the [API recipes](recipes.md#api-and-sign-in-recipes).

### A call that stays live

A backend may send its data as it changes, with a GraphQL subscription or a socket of its own. Your tool keeps the connection, signs in and connects again. You only say what it heard, by the name of a call you already have ([0098](decisions/0098-a-call-may-stay-live.md)):

```ts
import { createContractLayer } from '@inregister/release/core';
import type { LiveCall } from '@inregister/release/core';

const orders: LiveCall = (input, sink) => {
  const events = new EventSource(`/api/orders/live?shop=${encodeURIComponent(String(input.shop))}`);
  let lost = false;
  events.onmessage = message => sink.next(JSON.parse(message.data)); // the whole new answer
  events.onerror = () => (lost = true);
  events.onopen = () => {
    if (lost) sink.changed(); // something was missed: ask the call again
    lost = false;
  };
  return () => events.close();
};

createContractLayer({ client, ...contract, live: { 'orders.list': orders } });
```

- Pages and the definition stay as they are. The answer goes into the one cache, so everything that shows the call changes together.
- `sink.next(answer)` takes the whole answer, checked against what the call `returns`. `sink.next(last => answer)` makes the next from the last, for a message that holds one change. `sink.changed()` asks the call again.
- The stream is open while a page shows the answer, one for each input. It ends a quarter of a second after the last part of a page showing it goes, and stays open if one shows it again by then. So a framework that mounts a part twice while developing opens one stream and asks once.
- It is for a call that reads. A call about the signed-in visitor, or one whose token the gateway adds, takes only [a stream your gateway holds](sign-in.md#a-live-answer-through-the-gateway), or `changes` on the call.
- For GraphQL subscriptions, copy `live.ts` from the `api-graphql` or `api-apollo` [recipe](recipes.md#api-and-sign-in-recipes).

## Rules on a field

A rule on what is typed is a setting of the field, and the browser checks it. No site code is needed. The words for it are content.

```json
{ "use": "text-field", "props": { "name": "email", "kind": "email", "required": true }, "text": { "label": "@words.signup.email", "invalid": "@words.signup.bademail" } }
{ "use": "text-field", "props": { "name": "password", "kind": "password", "required": true, "minlength": 7 }, "text": { "label": "@words.signup.password", "invalid": "@words.signup.shortpassword" } }
{ "use": "text-field", "props": { "name": "code", "digits": true, "minlength": 6, "maxlength": 6, "required": true }, "text": { "label": "@words.signup.code", "invalid": "@words.signup.sixdigits" } }
```

| Rule | Setting |
|---|---|
| Must be filled in | `required` |
| An email or web address | `kind`: `email` or `url` |
| At least, or at most, so many characters | `minlength`, `maxlength` |
| Digits only | `digits` |
| A number in a range | `number-field` with `min`, `max` and `step` |

A press that sends a field which does not fit makes no call: the browser shows the message on the field, and the outcome is `invalid`. What only the backend knows, such as an address already taken, is the call's answer, shown in a `field-error`.

## A shell round your pages

A bar or sidebar round every page is one page of its own, drawn once. It keeps a named place where your router's content goes ([0106](decisions/0106-a-page-keeps-a-place-for-the-sites-own-content.md)):

```json
{
  "name": "app-shell-page",
  "level": "page",
  "kind": "composition",
  "route": "/app-shell",
  "purpose": "The bar and sidebar round every screen.",
  "slots": ["content"],
  "composition": [{ "app-shell": { "main": [{ "outlet": "content" }] } }]
}
```

`app-shell` is your own block with a `main` slot. The place is one empty element. Ask for it by name and put anything in it: your own content, or another `ir-page`.

```js
const shell = document.querySelector('ir-page[page="app-shell-page"]');
const inside = document.createElement('ir-page');
shell.place('content').append(inside);
const show = name => inside.setAttribute('page', name); // your router calls this
```

In React, portal into it, so React still owns what it draws:

```jsx
const shell = useRef(null);
const [place, setPlace] = useState(null);
useEffect(() => setPlace(shell.current.place('content')), []);
return (
  <>
    <ir-page ref={shell} page="app-shell-page" />
    {place && createPortal(<ir-page page={current} />, place)}
  </>
);
```

- Hand both `ir-page`s the same `contract`, so they share state.
- A page drawn inside says `"frame": "plain"`, and has no `main` region of its own when the shell has one.
- The shell is not drawn again as the page inside changes, so its open parts and focus stay.
- With `drawPage`, the call is `pagePlace(element, 'content')`.
- From a server the place is empty. Put content in it before sending if you want it on the first paint; taking the page over keeps it.
- When a visitor signs out, what you put in the place yourself is yours to clear.

## Where each screen step starts

Settings name screen steps, such as `"1 md:2"` or a node's `"screens": "lg"`. The steps are `sm`, `md`, `lg`, `xl` and `2xl`. They start at 40, 48, 64, 80 and 96rem. A site may move them, once, in `inregister.json`:

```json
{ "screens": { "sm": "37.5rem", "md": "56.25rem", "lg": "75rem", "xl": "96rem", "2xl": "120rem" } }
```

- A width is in `rem`, so a reader who zooms the words moves the steps with them. It is above `20rem` (320px).
- Each step is wider than the one before. A step left out keeps its usual width.
- No step is added, and nothing changes where a step is used. Container sizes (`@md`) do not move.

The brand stylesheet, the registry's `/stylesheet.css`, pages a server draws and the behaviours that measure the screen all use these widths. A CSS media query cannot read a setting, so the widths are written into the atoms' stylesheet:

- A site that follows the registry needs nothing more. `/stylesheet.css` already holds them.
- A site that loads the release's `ir-atoms.css` loads the file `generate` writes in its place, `web/ir-atoms.screens-<hash>.css`. Its name changes when the widths do.
- A site that builds the atoms' stylesheet itself passes what it built through `withScreens(css, screens)` from `@inregister/definition`, once.
- Your own Tailwind classes, such as `md:flex`, follow your own theme. Set `--breakpoint-md` there to the same width.

With no `screens`, every file is the same as before.

## Following a registry live

A site draws first from what it was built with. Then it can follow its registry and take each accepted change as it lands. `followDefinition` does it, and fetches only what changed ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)).

```js
const definition = await (await fetch('/src/inregister/web/definition.json')).json();
const following = ir.followDefinition('https://registry.example.com', {
  built: definition,
  onApp: ({ contract, plan }) => layer.setContract(contract, plan),
  onDefinition: next => (page.definition = next),
  onState: ({ key, value }) => {
    if (key === 'brands') brandStyleElement.textContent = value;
  },
  onConnection: connected => console.log(connected ? 'following' : 'reconnecting'),
});
// following() to stop.
```

- `url` is the registry's address. `http` and `https` are turned into `ws` and `wss`, and `/live` is added.
- `built` is your `web/definition.json`. Its `index` holds a hash for each piece: each block, each page, the words of each language and so on. Build again after you update the release, so that it is there.
- The registry lists its own pieces under the `index` key. Only the pieces that differ are fetched. The site swaps when every one of them matches, so it never draws a mix of two versions. A set that is not complete in 15 seconds is said once in the console, and the site connects again.
- `onInStep` is called once, when the registry holds exactly what was built. A page that waits for the registry before it draws uses it, such as one a [server drew](server-rendering.md#the-browser-takes-the-page-over).
- `onDefinition` gets a definition that differs from the one drawn. It is already the one in use (`useDefinition`). If it throws, the one before is handed back.
- `onApp` gets the app state, before `onDefinition` and in the same turn. See [app state that changes live](#app-state-that-changes-live).
- `brands` is followed too, and arrives at `onState`, whole. Only the parts that changed are sent. Give `keys` to follow others. `following.subscribe(keys)` and `following.unsubscribe(keys)` follow more on the same socket, such as the `changed:` keys a contract layer asks for.
- **Last good.** One copy of the whole definition is kept in `localStorage`, per registry address and project, once it was complete, could be drawn and drew. With the registry down, the site draws it. A definition that cannot be drawn is never swapped in, and is said once with `console.error`, with the cause.
- A registry that has no `index`, or a definition built without one, is followed by the `definition` and `plan` keys, whole. Nothing else to do.
- A site that draws its own screens and wants only the app state adds `only: 'app'`. It takes the `def:app` piece and nothing else of the definition.

`followRegistry(url, { keys, onState })` is what `followDefinition` is built on. It still follows any keys one by one: `onState` is called with each key's value when it first arrives, and again every time it changes. It reconnects by itself, waiting longer each time (500 ms up to 15 s) with some chance in the wait, so many pages do not return at once. `onMissing` is told when a key is not there. A site that follows `definition` this way still works as before.

#### App state that changes live

`layer.setContract(contract, plan)` takes newer slices, actions and owners into a running page, one owner whole or not at all:

- An owner made of declarations alone is taken, when every call its actions name was in the build and is the same.
- **What has to do with the visitor changes only with a build.** That is an owner with a slice marked `visitor` or one inside or around it, or with an action that writes into or reads such a slice, or that makes a visitor's call and passes the answer on in `sets` or `runs`, and every action that runs one of those or is run by one. Adding an item to a signed-in visitor's saved list cannot change live. Adding a field to a theme picker that no visitor's action reaches can. A React app that reads pages with `usePageData` gives the layer the app state in `onApp`, so the layer knows what is the visitor's. See [0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md).
- An owner with code, or with an action that names a new or changed call, keeps what it was built with. A new one answers `absent`. The console says why, once. It needs a build.
- **Calls, APIs and maps never change live.** The client that sends calls was written by the build, so a writer at the registry cannot send a visitor's browser to a new address.
- A value you hold is kept when only `initial` changed, or when it still fits a new shape. Otherwise it goes back to `initial`, with a warning. A change to `keep` or `shareAcrossTabs` sets it back and deletes the old stored copy. A removed slice leaves memory.
- The layer needs `plan: definition.plan` and `constraints: definition.contract.constraints`.

- **A project on a hosted registry** opens its socket only with a one-time code. See [following a project](#following-a-project). A shared registry asks for none.
- **A site trusts the registry it follows.** Its pages, words, styles, slices and actions come from there, so follow only a registry you run or trust, over `https`. What your backend calls are stays as the site's own build has them. A page's own `connect-src` rule can hold it to one address.

#### Following a project

A [project](registry.md#projects) on a hosted registry is followed with a one-time code, and only your server holds its key ([0123](decisions/0123-a-site-gets-its-live-code-from-its-own-gateway.md)). Mount [the gateway](sign-in.md#mount-the-gateway-on-your-server) and give it the project:

```js
// On your server. The key comes from your environment, never from code a page loads.
const gateway = createGateway({
  contract: { calls: {} }, // or your contract, when the gateway also makes calls
  clientOf: request => server.requestIP(request)?.address ?? '',
  live: { registry: 'https://registry.example.com/p/shop', key: process.env.INREGISTER_PROJECT_KEY },
});
```

```js
// In the page.
ir.followDefinition('https://registry.example.com/p/shop', {
  built: definition,
  ticket: '/ir-gateway/live-ticket',
  onDefinition,
  onState,
});
```

The page asks your gateway for a code before it connects, and again each time it connects again. `followRegistry` and `followBrand` take `ticket` too. `ticket` may also be your own function that gets a code. An ask is given up after 10 seconds (`ticketWait`), said once in the console, and tried again.

Anyone who can reach your gateway can follow the project: it gives a code to any caller from your site's own pages, within the gateway's limits. What a public site follows is what it is drawn from. If the project must stay private, check who is asking before the request reaches the gateway.

**In the React demo**, the address is set when the site is built, with `INREGISTER_URL`:

```sh
INREGISTER_URL=https://registry.example.com bun run demo:react
```

`apps/react-demo/src/live.ts` reads it. When it is empty, the site shows what it was built with and never follows. When it is set, the site follows with `followDefinition`, draws again on each change and hands app state to `layer.setContract`. On Vercel, set it as a project environment variable. The demo carries the font and picture files it was built with, so it asks its own address for those (`apps/react-demo/src/own-address.ts`). A file registered after the build is asked of the registry.

**A site never goes blank because of its registry** (issue 247). `followDefinition` asks `whyNotDrawable(value)` before it swaps: the parts a drawing reads must be there, and every block or composition a card uses must have a card in the shared list. A definition that fails, or a message that is not JSON, is not drawn. The site keeps drawing the last good one, which it keeps in `localStorage` per registry address and project (nothing over 3,000,000 characters is kept, and a copy that is corrupt or no longer drawable is ignored). If nothing was kept, the site draws the one built into it. The same happens when the registry is down at first load. Each bad definition is reported with one `console.error` that names the cause, such as `the shared list has no entry named "navbar"`. A later good definition is taken as normal. `bun run live-site` has a scenario for this: it hands the page an index with a composition missing, then a message that is not JSON, and checks that the page stays drawn and each error is logged once.

A site that follows a registry still loads only the blocks it was built with. A change that needs a new block needs a new build. Set `INREGISTER_BUILD_HOOK` on the registry and each accepted change asks the host to build again. See [the registry service](registry.md#the-build-hook).

### A site fixed at build time

**This is experimental, and may change or go.** Following the registry live is the normal way, and it needs the whole library: the next change may use any atom. A site that will never follow one may say so, and ship less ([0089](decisions/0089-a-site-may-be-fixed-at-build-time.md)). It is off unless asked for. It stops brand and word changes as well, though it leaves both whole: each then needs a new build.

```json
{ "fixedAtBuild": true }
```

`generate` then writes:

- `web/definition.json` with only the cards your pages reach;
- `web/ir-atoms.css`, the release's stylesheet with the rules of the atoms and settings your pages give, and no others ([0221](decisions/0221-a-fixed-site-ships-the-rules-of-the-settings-it-gives.md)). Import it in place of the release's;
- `web/jsx.d.ts` with those atoms only, so `<ir-slider>` in React code fails the type check when no page uses it.

It says what it left out and what it kept. Words, content, icons, images, brands and the runtime are kept whole. The shared list and `find` still hold every atom, and so does your registry.

`generate` also draws each mix of three or more settings your pages give an atom, and keeps what it writes. Where it cannot, it keeps every class of that atom and says so.

Name every block your own code places or draws in `keep`, even one a page also uses. `generate` cannot read the settings your code gives it, so without this a setting no page gives has no rules:

```json
{ "fixedAtBuild": { "keep": ["slider"] } }
```

`generate` refuses, and writes nothing, when `INREGISTER_URL` is set. `inregister draw` does not start with `--follow`. A fixed page that calls `followDefinition` or `followRegistry` says why on the console and stays as built.

For a sample shop of about twenty atoms on two pages, gzipped:

| File | Before | Fixed at build time |
|---|---|---|
| `web/definition.json` | 11.1 KB | 2.4 KB |
| The atoms stylesheet | 35.0 KB | 19.0 KB |

`packages/release/test/fixed-at-build.test.ts` holds both to a budget, and the first column's `web/definition.json` too.

## Following only the brand

A site whose screens are still its own can follow just the brand. `npx @inregisterai/migrate --registry <address>` wires this for a migrated site, so do not write it by hand there.

```js
import { followBrand } from '@inregister/release/core';

const stop = followBrand('https://registry.example.com', {
  onBrand: read => console.log(read('--color-action')),
});
```

- `onBrand` is the one option. It is called after each change, and at once when a change is already held. `read` gives the resolved value of a setting on the page.
- Callers of one address share one connection. `stop()` stops, and takes the live look away when the last caller has stopped. On a server it does nothing.
- However the page loads `brands.css` (`migrate`'s own, `web/brands.css` in a `<link>`, a CSS `@import`, a bundler or Next.js), it follows. A copy in no layer takes the new values where it stands, so what your CSS beats, it still beats.
- The live settings sit in the `inregister` cascade layer. A custom property your own CSS declares under the same name, in no layer, wins.
- A `brands.css` from another origin needs `crossorigin="anonymous"` on its `<link>`, and CORS from that origin, so the page can read it.
- A content security policy needs the registry in `connect-src`, as `wss://` (`ws://` for a local one).
- It needs no inline style: the sheet is a constructed one the document adopts. Only a browser without constructed sheets gets one `<style>` element.
- The first view is the brand the site was built with, so the site still draws with the registry down.

## Sign-in and the gateway on a server

A site with sign-in, or with a secret key of its own, mounts the gateway on its own server. A release carries it: `import { createGateway } from '@inregister/release/gateway'` (`web/gateway.js`, or `web/gateway.cjs`, with types). It is Node only and sits in no browser entry, so a token or a visitor's session never reaches a page. The whole guide, and the options it asks for, are in [sign-in and the gateway](sign-in.md#mount-the-gateway-on-your-server).

## Drawing on a server

`web/server.js` draws a page to HTML under Node with the same blocks and drawer, so the first view arrives as real HTML before any script runs:

```js
const server = await import('./vendor/inregister/web/server.js');
const html = server.renderPageToHtml({ definition, page: 'home-page', language: 'en', data: {} });
```

It takes the same options as `renderPage`, without `onAction`. The result is the page's own element with everything inside it, plus a small stylesheet for the column layouts that only a browser can measure. Once the runtime is in the browser, call `drawPage` on that element with the same options and `inSteps: true`: it wakes the atoms over a few short turns, then adopts every atom's own element and draws none of them again. Some atoms, such as links, buttons and text fields, still draw their own inside once more as they wake.

A server that draws a visitor's data into the page sends it with `Cache-Control: private, no-store`, so no shared cache gives one person's page to another and the browser does not keep it.

A server in another language, such as PHP or .NET, asks the release's drawing service for the same HTML: see [drawing pages on a server that is not JavaScript](server-rendering.md).

A page with parts (`"part": true`) draws them in the light DOM by default, which works on any host. Pass `partStylesheets: ['/vendor/inregister/web/ir-atoms.css', '/src/inregister/web/brands.css']` and each part is written as declarative shadow DOM instead: a `<template shadowrootmode="open">` with a `<link>` to each sheet inside it, so the browser shares the fetched files. `mountPart` on such a host takes the shadow root over and swaps the links for the shared adopted sheet. Leave it out where the host's stack strips `<template>`. A site's own coded atoms are drawn too, when they are registered after `server.js` is imported: see [on a server](blocks-guide.md#on-a-server). `server.js` also exports `fromContentfulRichText` and `contentProblems`.

The registry uses the same drawer to serve pages as HTML5 at `/pages/<name>`.

### Blocks in a page of your own

A post in a content system is your own words with a few blocks in it. `renderBlockToHtml` draws one composition by itself, by its registered name:

```js
const html = server.renderBlockToHtml({
  definition,
  id: 'post-7-1', // the block's own id, once on the page
  block: 'plan-card',
  language: 'en',
  props: { plan: { id: 'solo', name: 'Solo', features: ['One seat'] } },
  text: { chooseLabel: 'Choose Solo' },
});
```

In the browser, `drawBlocks` takes every one of them over, each in the element whose `data-ir-block` is its id. Give it the same values, and one contract layer for the whole page:

```js
ir.drawBlocks(blocks, { definition, language: 'en', inSteps: true, onAction: request => layer.run(request) });
```

`drawBlock(element, { id, block, props, text, ... })` draws one. Call either again with a new definition or new values, and only what changed is drawn. For a block that no server drew, write an empty `<div data-ir-block="post-7-1"></div>` and it is drawn there.

- **Give each block an id of its own:** a lower-case letter, then letters, digits and `-`, at most 64. Every id the block needs is made from it, so the same composition twice in a post shares none.
- **What you hand in is only a value.** A setting or a word that looks like a bind, a `#word` or markup is shown as it is. `blockProblems(definition, { block, props, text, slots })` says what does not fit the card, and drawing says it on the console.
- **A slot takes more blocks,** `slots: { panels: [{ block: 'plan-card', key: 'a', props, text }] }`, with a `key` where the composition picks by one.
- **A slot takes your own content too,** as a place: `slots: { action: [{ place: 'words' }] }`. It is drawn as one empty element, `<div data-ir-place="words">`, and you fill it, on the server before you send it or in the browser. The runtime leaves what is in it alone. A place is refused in a slot the composition draws once for each item.
- **A composition reads no page data and no shared state,** so a block draws only from what it is handed. Its actions run as usual. An event that only a page answers, such as `expand`, is heard by no one here.
- **`earlyPress` and `firstStyles` work on a post** as on a page.

The reasons are in [record 0149](decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md).

### The first paint

A browser paints nothing until every stylesheet in the head has come. On a slow phone that is most of the wait. `firstStyles` writes the rules the drawn page uses into the page itself, and brings the whole sheets after it:

```js
const { tags } = server.firstStyles({
  html, // the drawn page, and any HTML of your own around it
  sheets: [
    { href: '/vendor/inregister/web/ir-atoms.css', css: atomsCss },
    { href: '/src/inregister/web/brands.css', css: brandsCss },
    { href: '/site.css', css: siteCss },
  ],
  brand: 'a', // the brand on the page's root
});
```

Put `tags` in the head in place of the links to those stylesheets, in the same order. A site with a content security policy passes its `nonce`. A framework that writes the head itself takes `css`, `script` and `hrefs` instead.

The whole sheets take over together once all have come, and the first styles go. If one cannot be fetched, the first styles stay. Without scripts, the sheets are linked as usual.

What a page draws later may need a rule the first styles left out. So wait for the whole sheets before the runtime takes the page over:

```js
await ir.stylesReady();
ir.drawPage(target, { ...options, inSteps: true });
```

On a page with no first styles it waits for nothing ([0144](decisions/0144-a-drawn-page-is-ready-before-the-code.md)).

`server.js` also exports `fontHeadTags(definition.fonts, brand)`. It gives the font preload tags for your page's head. See [Fonts](#fonts).

### A press before the code arrives

On a slow phone the page is there a few seconds before the code that makes its buttons work. `earlyPress` gives a script for the page's head, under 1 kB gzipped, that answers a press until then:

```js
const head = server.earlyPress({ nonce }); // leave out nonce when your content security policy does not ask for one
```

Put it in the head of a page drawn with `renderPageToHtml`. A host that writes the tag itself, such as React, or that allows a script by its hash, takes the script's text from `server.EARLY_PRESS`.

- **A button that only opens or closes a dialog or drawer of the page works at once.** Its press is written `{ "open": "edit" }` or `{ "close": "edit" }` and nothing more. The server marks such buttons. Focus moves into the window, Escape closes it, and the page behind is out of reach.
- **A tab whose press does nothing else is chosen at once.** Its panel shows. The live tabs start from that choice, and `choose` is raised once ([0145](decisions/0145-tabs-answer-every-press.md)).
- **Any other press of an atom's button is remembered, the last one only,** and made once when the page is live. So is an `open` with an action beside it. A press on a disabled button does nothing. A button that sends a form is left to the browser.
- **`drawPage` and `ir-page` take over by themselves.** A window opened early stays open, with its focus and its scroll, and the overlay stack knows it from then on. One the reader has closed again stays closed. The script then stops listening.

Until the code arrives, a press outside the window does not close it, Back leaves the page, and a part shown only while the window is open is not there yet.

A site that moves the drawn page into an element of its own, as a React host may, uses `moveDrawnPage`. Do it all in one turn, with the new element already on the page:

```js
import { moveDrawnPage } from './vendor/inregister/web/core.js';

const page = document.createElement('ir-page');
page.setAttribute('page', 'home-page');
drawn.after(page);
moveDrawnPage(drawn, page); // `drawn` is the element renderPageToHtml made, with data-ir-page on it
page.contract = layer;
```

Moved by other means, an open window closes, focus is lost, and every entrance plays a second time.

### With Next.js

The App Router links every stylesheet a layout imports, and those links hold up the first paint. So import none of them, serve them as files of your own, and let the page carry its first styles.

1. **Read the sheets on the server.** Name each path in `outputFileTracingIncludes` in `next.config.js`, so that the host has the files when it draws the page again.

   ```ts
   // sheets.ts, on the server only
   import { createHash } from 'node:crypto';
   import { readFileSync } from 'node:fs';
   import { join } from 'node:path';

   const sheet = (name: string, path: string) => {
     const css = readFileSync(join(process.cwd(), path), 'utf8');
     return { css, file: `${name}.${createHash('sha256').update(css).digest('hex').slice(0, 12)}.css` };
   };
   export const SHEETS = [
     sheet('atoms', 'node_modules/@inregister/release/web/ir-atoms.css'),
     sheet('brands', 'src/inregister/web/brands.css'),
   ].map(one => ({ ...one, href: `/styles/${one.file}` }));
   ```

2. **Serve them** from `app/styles/[sheet]/route.ts`, with `dynamic = 'force-static'`, one `generateStaticParams` entry for each `file`, and `Cache-Control: public, max-age=31536000, immutable`. The name changes with the text, so a browser may keep it for good.

3. **Draw the page, with what goes before it.**

   ```ts
   // drawn.ts, on the server only
   import { earlyPress, firstStyles, renderPageToHtml } from '@inregister/release/server';

   export const drawn = (data: Record<string, unknown>) => {
     const html = renderPageToHtml({ definition, page: 'home-page', data });
     return { html, before: firstStyles({ html, sheets: SHEETS }).tags + earlyPress() };
   };
   ```

4. **Write both with `dangerouslySetInnerHTML`** and `suppressHydrationWarning`, `before` in an element of its own ahead of the page. In a client component, make them only when `typeof window === 'undefined'`: React then keeps what the server wrote, and they are not sent a second time as data.

5. **Take the page over in an effect,** once the whole sheets are there. Hand over the answers the server drew with, so that nothing is asked for twice, then ask again, since a kept page may be older than its data.

   ```ts
   ir.useDefinition(definition);
   const layer = ir.createContractLayer({ ...definition.contract, plan: definition.plan, client });
   for (const [call, answer] of Object.entries(answers)) layer.prime(call, undefined, answer);
   await ir.stylesReady();

   const page = document.createElement('ir-page');
   page.setAttribute('page', 'home-page');
   ir.definePage();
   drawn.after(page);
   ir.moveDrawnPage(drawn, page);
   page.contract = layer;
   drawn.remove();
   setTimeout(() => layer.invalidate(Object.keys(answers)));
   ```

A page drawn over primed answers asks for nothing by itself. `invalidate` then asks each call once. A call that is already being asked is asked once more after that answer, never at the same time (0148). A call the server did not prime is asked as the page is drawn. When you count requests in the browser's tools, leave out `OPTIONS`: the browser sends one before a call to another origin that carries a token.

A site that follows its registry puts the live brand settings in a `<style>` after the whole sheets, so that they win.

## Fonts

A site carries no font files of its own. The brand stylesheet names each font by a fixed address, `/assets/files/<hash>.woff2`, and the registry serves those files.

There are two ways to make that address work on your site.

- **Proxy it to the registry.** Send `/assets/files/` on your own origin to the registry's. The files never change under their name, so cache them for good. On Vercel:

  ```json
  {
    "rewrites": [
      { "source": "/assets/files/:path*", "destination": "https://your-registry.example.com/assets/files/:path*" },
      { "source": "/(.*)", "destination": "/index.html" }
    ],
    "headers": [
      { "source": "/assets/files/(.*)", "headers": [{ "key": "cache-control", "value": "public, max-age=31536000, immutable" }] }
    ]
  }
  ```

  Put the font rewrite before the catch-all. A static file in the build wins over a rewrite, so a font registered after your build still loads from the registry. Any host can do the same: a reverse proxy rule, a CDN origin or a redirect for that one folder.
- **Carry the files in the build.** `bun run generate` writes the fonts the brands use to `generated/web/assets/files/`. Copy that folder to `assets/` in your build output, or name your served folder with `--files` (see [where font and picture files land](#where-font-and-picture-files-land)).

### When a bundler reads the stylesheet

If your bundler reads `brands.css` (you import it from your own CSS or code), tell it to leave `/assets/files/` addresses alone. Rspack's own CSS and webpack's `css-loader` treat an address that starts with `/` as a file to bundle, and the build stops with one error per font:

```text
Module not found: Can't resolve '/assets/files/<hash>.woff2'
```

The address is meant for the browser, and the proxy or the copied folder above answers it. Turn off address handling for CSS:

```ts
// rspack.config.ts
module: { rules: [{ test: /\.css$/i, type: 'css', parser: { url: false } }] },
plugins: [new rspack.CopyRspackPlugin({ patterns: [{ from: 'src/inregister/web/assets', to: 'assets' }] })],
```

With webpack and `css-loader`, pass `{ loader: 'css-loader', options: { url: false } }`, or `url: { filter: url => !url.startsWith('/assets/files/') }` to keep handling your own addresses. Vite and Next.js leave an address that starts with `/` as it is, so they need no setting. Both demo apps in this repository build this way (`apps/plain-demo/rspack.config.ts`, `apps/react-demo/rspack.config.ts`), and CI builds them.

The bundle's `fonts` says which files to preload. For each brand it lists at most two: the body face and the heading face, Latin, upright. Those are the ones the first screen needs. Preloading more would hold back the rest of the page for faces that may never show. The other faces load when the text needs them.

A server-drawn page writes the tags in its head, before the stylesheet, with `fontHeadTags`. A single page app writes brand A's tags into its HTML at build time, since that is the first screen unless something else is chosen. If `fonts.base` is a full address on another origin, a `preconnect` comes first.

Keep `brands.css` in the document itself, not only inside a shadow root. Browsers ignore `@font-face` rules in a shadow root. The blocks draw in the page with no shadow root, so linking the stylesheet in the head is enough.

## Images

Images and logos are served the same way as fonts, from the same `/assets/files/` address (`<sha256>.png`, `.jpg`, `.webp`, `.avif` or `.svg`), so the proxy or the copied folder above carries them too. A page never writes an address. It draws `{ "image": { "name": "logo" } }`, and the block reads the image from the bundle's `images` (`images.items[name]`: its pictures with their address, width and height, and its alt text key or decorative mark). A brand with its own picture shows it, and swapping a logo in the registry reaches a site that follows the `definition` key, which redraws its open pages. `bun run generate` writes the image files to `generated/web/assets/files/` with the fonts.

## Words and content from a content system

A page whose card says `"handedIn": true` gets its content from the app while it runs: pass `content` to `renderPage`, or set the `content` property of `ir-page`. It is checked against the page's shape, what does not fit is said on the console field by field, and the page is still drawn. `fromContentfulRichText` turns a Contentful rich text document into the shape `rich-text` takes, with headings, lists and pictures. Give it `image`, which names the registered image for an embedded asset. A resolved asset with no registered image is drawn from its address when its host is in `pictureHosts` ([0031](decisions/0031-content-may-supply-a-picture-address-from-listed-hosts.md)). Whatever `rich-text` does not draw is kept as a `leftOut` note, and `contentProblems` reports it, so nothing is lost in silence.

## Upgrading from 0.7

What a site changes to move to 0.8, with the fix for each change that breaks, is in the [changelog](../CHANGELOG.md#upgrading-from-07). Start with `migrate upgrade`, which makes the renames it can be certain of and lists the rest ([migrating](migrating.md#move-a-definition-to-a-newer-release)).

## On Windows and in .NET

Everything here works from a Windows machine: see [Windows](windows.md) for the PowerShell forms. A .NET app (MAUI, Blazor, ASP.NET Core) can follow a registry and write to it too: see [using a registry from .NET](dotnet-and-signalr.md). The generated MAUI files are brand settings and words only.
