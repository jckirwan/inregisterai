# @inregister/web

The web target of the InRegisterAi prototype. It holds three things:

- **The twelve coded blocks** as standard custom elements in the light DOM: `ir-button`, `ir-text-field`, `ir-heading`, `ir-text`, `ir-badge`, `ir-card`, `ir-stack`, `ir-row`, `ir-columns`, `ir-link`, `ir-code-sample`, `ir-brand-section`.
- **A page renderer**: `renderPage(target, options)` and the `ir-page` element. Both draw a page from `generated/web/definition.json`.
- **A contract layer for plain web use**: `createContractLayer({ client, state, actions, calls })`, built on the generated `createClient`.

Two demo apps use it: `apps/react-demo` (React 19 with Redux Toolkit) and `apps/plain-demo` (no framework).

## Commands

Run everything from the repository root. Every build, dev and typecheck script runs `bun run generate` first, because `generated/` is not committed.

```sh
bun install
```

| What | Command | Address |
|---|---|---|
| React demo, dev server | `bun run --cwd apps/react-demo dev` | http://localhost:4301 |
| React demo, build | `bun run --cwd apps/react-demo build` | writes `apps/react-demo/dist` |
| React demo, serve the build | `bun run --cwd apps/react-demo preview` | http://localhost:4311 |
| Plain demo, dev server | `bun run --cwd apps/plain-demo dev` | http://localhost:4302 |
| Plain demo, build | `bun run --cwd apps/plain-demo build` | writes `apps/plain-demo/dist` |
| Plain demo, serve the build | `bun run --cwd apps/plain-demo preview` | http://localhost:4312 |
| Type-check this package | `bun run --cwd packages/web typecheck` | |
| Type-check the React demo | `bun run --cwd apps/react-demo typecheck` | |
| Type-check the plain demo | `bun run --cwd apps/plain-demo typecheck` | |

The dev servers and the preview servers both include the stand-in backend. It answers the contract's own paths (`/v2/pricing/plans`, `/v2/team/members`, `/v2/team/invitations`, `/v2/signups`) with the files in `definition/contract/mock/`. The code is in `mock/routes.ts` (shared) and `mock/serve.ts` (the preview server).

## Pages and addresses

| Address | Page |
|---|---|
| `/` | `how-it-works-page`: the explanation of the system, drawn by the system |
| `/demo/signup` | `home-page` |
| `/demo/pricing` | `pricing-page` |
| `/demo/team` | `team-page` |

Every page is served at its real address in both demos. Typing an address, reloading and the back button work.

- The links between pages are `ir-link` blocks, placed by the `navbar` inside `page-shell` and `demo-shell`. The apps have no page buttons of their own.
- A plain click on a link to another page of the site changes page without a full reload. `clickedRoute(definition, event)` gives the route for such a click, or `undefined` when the browser should follow the link itself (another site, a modifier key, a new tab). `routeOf(pathname)` turns an address path into a route, and `inSiteRoute` is the part of this that needs no browser. All three are in `src/routing.ts`.
- The React demo reads the route from the address with the browser's history (`apps/react-demo/src/useRoute.ts`). There is no router library.
- The plain demo keeps one HTML file for each page. Its build reads the routes from the definition, so a new page needs no change to the app. On a click it gives `ir-page` the new `route`.
- The servers answer any request for a page with the app, and leave files and the backend's paths alone. `isPageRequest`, `pageRoutes` and `htmlFileFor` in `mock/routes.ts` hold that logic. The dev servers use Rspack's `historyApiFallback`, and `mock/serve.ts` does the same for a build.

The Spanish and French text in the sample was written for the prototype and should still get a native speaker's read.

## Blocks

A block takes its props and its text as attributes, or as the properties of the same names. A block's source holds no words.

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

| Element | Props | Text | Events |
|---|---|---|---|
| `ir-button` | `size` | `label` | `press` |
| `ir-text-field` | `name`, `kind` | `label` (required) | `change` with `{ value }` |
| `ir-heading` | `rank` | `text` | |
| `ir-text` | `tone` | `text` | |
| `ir-badge` | | `label` | |
| `ir-card` | `emphasis`, `picked` | | |
| `ir-stack` | `gap`, `push` | | |
| `ir-row` | `spread`, `grow` | | |
| `ir-columns` | `min` | | |
| `ir-link` | `to` (a route) | `label` | |
| `ir-code-sample` | | `code` | |
| `ir-brand-section` | `brand` | | |

Things to know:

- Events are DOM `CustomEvent`s that bubble. `ir-text-field` stops the browser's own `change` event at the block and raises its own, so a listener hears one event, with the value.
- `ir-text-field` draws a real `<label for>` and `<input id>`. With no `label` it draws nothing and sets `data-ir-missing="label"`.
- `ir-row` is a size container. Its items sit side by side once the row's own box is 24rem wide, and stack below that. `ir-columns` fits as many equal columns as its box allows. Neither looks at the screen size.
- `ir-columns` takes `min`: `regular`, `wide` (a column must be wider before another fits beside it) or `full` (every block takes the whole width).
- `ir-link` draws a real `<a href>`. Its `to` must be the route of a page, and the check enforces that. A link to the page being shown gets `aria-current="page"`. Keyboard focus is visible.
- `ir-code-sample` draws `<pre><code>` and sets the code with `textContent`. A wide line scrolls inside the block and never widens the page. It uses the shared setting `--font-code` and the brand's surface, line and text colours. Code is always left to right.
- `ir-brand-section` only sets `data-brand` on itself. Everything inside it takes that brand's settings.
- Layout blocks (`ir-card`, `ir-stack`, `ir-row`, `ir-columns`, `ir-brand-section`) take their children as their one slot.

Call `defineBlocks()` once to define the elements. `renderPage` does it for you.

There is one way for a block to get in. Its card names the file that holds its element, under `targets.web`, and `bun run generate` writes one `register` call for each card into `registerOwnBlocks()` in `generated/web/registered.ts`. A site calls it once, so no bundler drops it as unused. The product's own blocks come in this way, and so does a block a company keeps in a folder of its own. Nothing is added to the list by hand. A block's author builds on `IrBlock`: on a release, from `@inregister/release/core` ([a site's own atom](../../docs/blocks-guide.md#a-sites-own-atom-from-card-to-page)).

## Styling

`src/styles.css` is the one stylesheet. It imports Tailwind v4 and the generated `brands.css`. Its `@theme inline` block maps utility names onto brand settings, so `bg-ir-surface` emits `background-color: var(--color-surface)`. Settings with no Tailwind theme name (border widths, heading case, shadows) get one `@utility` each. No colour, radius, font or border value is typed into a block.

An app imports it from its own CSS entry and adds its own sources:

```css
@import "../../../packages/web/src/styles.css";
@source "./";
```

In Rspack the rule is `{ test: /\.css$/i, type: 'css', use: ['@tailwindcss/webpack'] }`.

Brand is `data-brand="a|b|c"` on the page or on any section. Two brands can be on screen at once.

## Renderer

```ts
import { renderPage } from '@inregister/web';

renderPage(target, {
  route: '/demo/pricing',     // or page: 'pricing-page'
  language: 'es',
  data: { plans },            // by the names on the page's card
  onAction: request => {},    // { action, args, origin }
});
```

It sets `lang` and `dir` on `target`, expands composites, handles `each`/`as`, `when`, `outlet` and `slots`, resolves `$bind` and `$word` (plain, `select`, and number forms through `Intl.PluralRules`), and ties `on` to `onAction`. Text always goes in as text, never as HTML.

`ir-page` wraps it: `<ir-page route="/demo/pricing" lang="es">`. Set its `contract` property to a contract layer and it fetches its own data and runs its own actions. Changing its `lang` attribute redraws the page in that language.

`ir-page` draws the page at once, before its calls answer. Each call's answer reaches only the parts that read it. The page reads where each call is as `status.<name>` (`pending`, `ready` or `error`), and a node that reads `data.<name>` waits until that call is `ready`. A failed call ends its wait and is said on the console. Each call that answers or fails raises `ir-data`, with `{ name, call, status, reason? }`. While any call is pending, the page's root carries `data-ir-waiting="<names>"`. Outside `ir-page`, hand `drawPage` the `data` and `status` you have, and call `loaded(data, status)` on its handle as calls answer.

A page may read shared state with `state.` binds. Hand `renderPage` the state as `state`, or let `ir-page` take it from its contract layer. `ir-page` draws again when a piece of state the page reads changes. Drawing the same page again keeps what a person has typed into its fields.

## Contract layer

```ts
import { createContractLayer, definition } from '@inregister/web';
import { createClient } from '../../../generated/contract/client.ts';

const layer = createContractLayer({
  client: createClient({ baseUrl: '' }),
  state: definition.contract.state,
  actions: definition.contract.actions,
  calls: definition.contract.calls,
  constraints: definition.contract.constraints, // what an action's inputs must be
  plan: definition.plan,
});

layer.state.subscribe(state => {});       // shared state
const data = await layer.load(pageCard);   // a page's data
await layer.run(request);                  // a named action
```

An action with a `call` reads the fields in the nearest `form` or `ir-card` around the block that asked, checks them with the browser's own validation, and makes the call. An action's `sets` in the definition says which shared state it changes, and the layer carries that out with `applySets`. With a call, state is set only after the call has worked. No action is written by hand here.

A bind with `via` is passed through a named helper. The code for each helper is in `src/helpers.ts`, and `test/helpers.test.ts` runs every worked case from `definition/helpers.json` against it.

Only the generated client calls `fetch`. In the React demo the generated RTK Query api does the same job.

## Known gaps

- The site navigation is a row of links with no `<nav>` around it. There is no block for a landmark yet.
- The examples on the how-it-works page are whole composites with their own second-level headings, under a step's third-level heading. The heading order is not strictly right there.
- A format (`route`, `brand`) is only checked on a value typed into a node. A value that arrives through a bind is not checked.
- The sample has no right-to-left language. The renderer still sets `dir` from `rightToLeft` in `inregister.json`, and the blocks use start and end, never left and right.
- Redrawing a page still rebuilds its elements. Typed field values and the focused field are put back, but the cursor's place in a field and scroll positions inside blocks are not.
- A picked card differs only in its frame and surface. Nothing tells a screen reader which plan is chosen, because that needs words and the card has no text slot for them.
- Pressing Enter in a field does not start the action. The definition has no form block, so there is no real `<form>` to submit.
- The hard shadows in brand B point the same way in right-to-left, because the brand setting gives a fixed offset.
