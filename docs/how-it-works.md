# How it works

> The site's `/how-it-works` page is a shorter version of this explanation, drawn by the system itself. It is `definition/pages/how-it-works.json`: an ordinary page made of the same blocks, with its words in `definition/content/how-it-works.<language>.json`. The other pages are listed in [compositions and pages](reference/compositions.md). Every page of the site gets the same bar from `page-shell`, a `navbar` with the site's pages and, after a line, the demo app and the example health report. The three demo screens sit in `demo-shell` instead, the frame of a made-up product with its own bar and a link back to the site.

This page follows one page, the pricing page, from the files that describe it to the pixels on screen. It is for anyone who wants to understand the mechanism and not only watch the demos.

## The short version

There are four moving parts.

| Part | What it does | When it runs |
|---|---|---|
| The definition | Describes everything as plain files | It is written by people and AI tools |
| The check | Reads the definition and refuses it if a rule is broken | Before anything is built or shipped |
| The generator | Writes out what each platform needs | At build time |
| A target | Turns the definition into a real screen on one platform | In the app, while it runs |

The demos are thin. Almost nothing in them is specific to pricing or teams. They load the definition, ask a target to draw a page, and offer a few switches.

## 1. The definition says what the pricing page is

`definition/pages/pricing.json` is the whole page:

```json
{
  "name": "pricing-page",
  "route": "/demo/pricing",
  "content": { "key": "pricing", "shape": { "...": "a title and an intro" } },
  "data": { "plans": { "call": "plans.list" } },
  "composition": [
    { "use": "page-shell", "slots": { "main": [
      { "use": "pricing-table",
        "props": { "plans": { "$bind": "data.plans" }, "chosenPlan": { "$bind": "state.session.chosenPlan" } },
        "text": { "title": { "$bind": "content.title" }, "chooseLabel": { "$word": "plans.choose" } } }
    ] } }
  ]
}
```

It names two things from the shared list, says where its words come from, and says which backend call it needs. It contains no markup, no styling and no words.

`pricing-table` is itself described as data, in `definition/compositions/pricing-table.json`. It arranges a `card`, a `stack`, a `heading`, a `text`, `columns` and one `plan-card` per plan. `plan-card` is data too. Only the smallest pieces, such as `button` and `heading`, are code.

## 2. The check reads it before anything else happens

`bun run check` runs `packages/check`.

1. `loadDefinition` in `packages/definition/src/load.ts` reads every file into one object in memory.
2. Each rule walks that object and returns a list of problems. Nothing is drawn and no app is started.
3. If any problem is an error, the command exits with a failure.

Because a page is data, a rule can ask simple questions of it:

- Is every `use` a name in the shared list?
- Does every `$bind` path lead to something that exists? For `data.plans`, the rule looks up the call `plans.list`, reads the shape it returns, and compares that with what `pricing-table` says it needs.
- Does part of this page arrange blocks the same way an existing composite already does? Each node is reduced to a short line describing its arrangement, and the lines are compared.

That last one is why a page rebuilt from scratch is caught. Two pieces of code that do the same thing cannot be compared reliably. Two lists of lines can.

## 3. The generator writes out what each platform needs

`bun run generate` runs `packages/generate` and writes the `generated/` folder.

**Brands.** Each brand file, such as `definition/brands/b.css`, is a list of settings with no selectors. The generator wraps each one:

```css
[data-brand="b"],
:host([data-brand="b"]) {
  --color-surface: var(--palette-yellow);
  --button-surface: var(--palette-pink);
}
```

The author of a brand never writes a selector. The same settings are also worked out to their final values and written as Swift and MAUI files.

**The page descriptions.** Every card, the words and the content are bundled into `generated/web/definition.json` for the web target to load.

**The backend calls.** `definition/contract/calls.json` becomes `generated/contract/client.ts`, a typed client, and, when `inregister.json` has `"rtk": true`, `generated/contract/rtk.ts`, the same calls on Redux Toolkit. Nobody writes a call by hand.

## 4. Styling is prepared at build time

`packages/web/src/styles.css` is the only stylesheet for the blocks. It imports Tailwind and the generated brand stylesheet, then maps Tailwind's names onto the brand settings:

```css
@theme inline {
  --color-ir-button-surface: var(--button-surface);
  --radius-ir-control: var(--radius-control);
}
```

So the utility class `bg-ir-button-surface` compiles to `background-color: var(--button-surface)`. A block writes it as `ir:bg-ir-button-surface`: the stylesheet imports Tailwind with the prefix `ir`, so a site's own Tailwind, reading the blocks' code, finds no name it knows ([0045](decisions/0045-block-utilities-carry-the-ir-prefix.md)). No block has a colour in it. Each block has class names that point at settings, and the brand decides what the settings are.

Rspack builds each demo, and Tailwind compiles this stylesheet as part of that.

## 5. In the browser, a page is drawn from its description

`renderPage` in `packages/web/src/render/render-page.ts` does this:

1. It finds the page card by route.
2. It sets `lang` and `dir` on the page's root element.
3. It builds a scope: the page's content in the current language, and its data.
4. It walks the page's nodes. For each node it:
   - repeats it once per item if it has `each`
   - skips it if it has a `when` that is not true
   - looks up the card for the name in `use`
   - works out its props by following each `$bind` path in the scope
   - works out its text by following a `$bind`, or by looking a `$word` up in the current language
5. What happens next depends on the kind of card:
   - **A coded block** becomes a real element. `button` becomes `<ir-button label="Choose">`.
   - **A composite** starts a fresh scope holding only its own props and text, and its own nodes are walked in turn.

So composites disappear as the page is drawn. `pricing-table` and `plan-card` never exist in the page. What ends up on screen is only the small coded blocks, arranged the way the descriptions said.

Words with a number in them are handled here too. For `team.count`, the browser's own `Intl.PluralRules` picks the right form for the language, and the blank is filled in.

## 6. A coded block is a small standard web element

`packages/web/src/blocks/button.ts` is all of the button:

- It is a custom element that watches its `label` and `size` attributes.
- It puts a real `<button>` inside itself.
- It gives that button class names that point at brand settings.
- It sets the label with `textContent`, so words can never be read as markup.
- When pressed, it raises an event called `press`.

It has no words, no colours and no knowledge of pricing, brands or languages.

### How a block gets onto the list: the registry

The product does not simply build a block such as a dialog. It builds the registry, and a block is registered in it.

A registration is a card plus the code that draws it on a target. The card names the code:

```json
{ "name": "wordmark", "level": "atom", "kind": "coded", "targets": { "web": "wordmark/web.ts" }, "control": "self" }
```

There is one way in, and it is the same for everyone.

1. `loadDefinition` reads the cards in `definition/` and in every folder named under `registerFrom` in `definition/inregister.json`. It also reads the code each card names, as text.
2. The check reads both halves. See below.
3. The generator writes `generated/web/registered.ts`: `registerOwnBlocks()`, one `register` call for each coded card. The web target calls it and nothing else. No list is kept by hand.

The atoms come in this way. A composition such as `combobox` is a recipe instead (`recipes/combobox/`), made of atoms and behaviours with no code of its own. So does `wordmark`, which lives in `registered/`, outside the product's packages, the way a company's own block would.

**What the check asks of a coded group.** An atom is built on a browser element. Anything bigger must be made from the blocks on the list. So a coded entry above atom level says what it is made from (`madeFrom`) and, if it has a surface of its own, the one browser element it is built on (`builtOn`). Its code may make that element, plain wrappers, and blocks from the list. If it makes its own `<button>`, the check refuses it (IR706) and names the `button` block. A registered dialog cannot hand-roll its own close button. The code may not hold words or colours either, and `madeFrom` must match what the code uses.

`dialog` is the browser's own `<dialog>`, opened with `showModal()`. The browser keeps focus inside it and closes it on Escape. Its heading is the `heading` atom, and its close button is the `button` atom with the close icon in a square frame (`iconframe`). The button only raises `press`; the dialog's own composition says that a press closes the window. A page can open it with a button that asks for a named action which sets shared state, and pass that state to the dialog's `open` setting. When the dialog closes it raises `close`, and the page ties that to another action. Nothing on the page is drawn again, so the button that asked is still there, and the browser puts focus back on it.

`tooltip` is a composition (#226): a row holding what it describes, and a card with the tip look that the `hover-tip` behaviour shows on focus and on a resting pointer, and `anchor-position` places in the browser's top layer. It takes words only, so nothing inside it can be pressed.

**Other names.** A card can list other names people use, such as `modal` for `dialog` and `skeleton` for `placeholder`. A page that asks for one is told the real name.

**Left out on purpose.** `definition/left-out.json` lists what the list does not have, and why. The product has no hover card: content that shows only while the pointer rests on something cannot be reached by keyboard or touch. A page that asks for one is told the reason and what to use, a `popover` (IR120). A company may still register its own. Two more are left out the same way: an auto-playing carousel (use a `list`, or the `carousel` recipe, which is still until a person presses play) and a custom-styled select (use `select`, or `combobox` to filter). The toast was on this list until [0061](decisions/0061-a-toast-that-waits-for-the-reader.md): it came back as a composition whose clock waits for the reader.

**Asking the list.** `bun run find modal` searches the shared list by name, other name and purpose, and says which targets can draw each answer. `--json` gives the answer as data for an AI tool.

## 7. Pressing something asks for a named action

In `plan-card`, the button's node says:

```json
"on": { "press": { "action": "session.choosePlan", "args": { "plan": { "$bind": "props.plan.id" } } } }
```

When the page was drawn, `renderPage` attached a listener for `press` to that button. When it fires, the listener works out the args and hands `plans.choose` and its args to the contract layer in `packages/web/src/contract/layer.ts`.

The contract layer is the only thing that talks to the backend. If the action is carried out by a call, it uses the generated client, which sends the request to the backend's real address. If the action changes shared state, it updates a small store.

The button does not know what happens when it is pressed. The contract layer does not know a button was involved.

### How the chosen plan gets highlighted

Three small pieces of data do this, and no code was written for it.

1. The action says what it changes. In `definition/state/session.json`, `session.choosePlan` has `"sets": { "session.chosenPlan": "@args.plan" }`.
2. The page reads shared state and passes it down. `pricing-page` gives `pricing-table` the prop `"chosenPlan": { "$bind": "state.session.chosenPlan" }`. Only a page may read shared state. A composite that tries is refused by the check.
3. A named helper compares. Each plan card gets `"picked": { "$bind": "plan.id", "via": "equals", "args": { "to": { "$bind": "props.chosenPlan" } } }`. There are no formulas in a description, so a comparison is a helper with a name. `definition/helpers.json` lists each helper with test cases that any platform's version must pass.

When the state changes, nothing is drawn again. Only the settings, words, parts and list items that read what changed are brought up to date, so a field keeps its focus and what was typed into it. A list keeps each item by its `key`, so an item that moves keeps its elements too ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).

## 8. Switching brand draws nothing

The brand switch in a demo sets one attribute, `data-brand`, on a wrapper. The browser then matches a different block of settings in the stylesheet, and every `var(...)` in every block takes its new value. No code runs in any block and nothing is redrawn.

That is also how two brands share a screen. The `brand-section` block is a wrapper that sets `data-brand` on itself and does nothing else. The how-it-works page uses three of them side by side, one for each brand.

Switching language works the same way: the words change in place, and nothing else is drawn again.

## 9. What the two demos add

**The React demo** keeps React for what React is good at here: the app's frame, the store, and fetching data. `apps/react-demo/src/PageView.tsx` is a small component that asks for the page's data through the generated Redux Toolkit calls and then hands a `<div>` to `renderPage`. React does not draw the blocks.

**The plain demo** is HTML pages and one script. It uses the plain contract layer and the same `renderPage`. Its build writes one HTML file for each page in the definition.

**Moving between pages.** Neither demo has page buttons of its own. The links are `link` blocks in the page, and each is a real `<a href>`, so typing an address, reloading and the back button all work. Each demo also catches a plain click on a link to another page of the site and changes page without a full reload, using the browser's own history. The React demo reads the route from the address. The plain demo gives its `ir-page` element the new route. The dev and preview servers answer every page address with the app, and still answer the backend's paths with the stand-in data.

Both are a few dozen lines. The point they make is that the definition and the web target do the work, and the app around them can be anything.

## 10. The scanner is separate

`packages/scan` does not use any of the above at run time. It reads an app's source files as text and looks for things that should have come from the definition: a raw `<button>`, a colour typed in, words between tags, a `fetch(` call. It reads the shared list so that its advice can name the block to use.

## What a person or an AI tool actually does

To add a page, you write one JSON file in `definition/pages/`, run the check, and the page exists in every demo. You do not write a component.

To add a block with behaviour of its own, you register it: write its card and its code, in the product or in a folder named in `registerFrom`, and run the check and the generator.

To add a brand, you write one settings file and add its name to `definition/inregister.json`. The check tells you if a setting is missing or a colour cannot be read.

To change a word, you edit a words file.

To use a new backend call, you add it to `definition/contract/calls.json`, and the check compares it with the backend's own description.

## What is there now, and what is not

- The registry runs as a service: MCP for AI tools, pages as HTML5, a WebSocket that sends each accepted change, sign-in and storage. See [the registry service](registry.md).
- A release carries the web runtime and the tool to a site with no product source. See [using it in a site](using-in-a-site.md).
- Nothing yet creates a new block's code for you. An AI tool can ask what already exists with `find` and change pages, words and brands with `register`.
- A full reading of a registered block's code. The check uses patterns, so it refuses what it cannot read.
- Blocks for phones. The generator writes brand settings and words for Swift, MAUI and Laravel, and no more.
- A real content system or backend. The sample's are stand-in files.
