import { OLD_STYLESHEET_FILE, RELEASE, STYLESHEET_FILE } from './library.ts';

/** The short README a release carries. Plain words, for the person adding it to a site. */
export function readme(atomCount: number): string {
  return `# ${RELEASE.name} ${RELEASE.version}

A release of InRegisterAi: the web runtime, ${atomCount} atoms, and the check. It needs no product source, no Tailwind setup and no bun. Node 20 or later runs the tool.

## What is here

| Path | What it is |
|---|---|
| \`web/core.js\` | The web runtime with no atoms: the page drawer, shared state, actions. It has no definition of its own: hand it yours. |
| \`web/blocks/<name>.js\` | One atom each. Importing one registers it. \`generate\` writes \`web/blocks.js\`, which imports only the atoms your pages use. |
| \`web/behaviours/<name>.js\` | One behaviour each. \`web/blocks.js\` imports the ones your pages use, so they work as soon as a page is drawn. One you did not import is loaded when a page first names it (record 0225). |
| \`web/helpers/<name>.js\` | The helpers few pages use, in four files. \`web/blocks.js\` imports the ones your pages use. One you did not import is loaded when a page first uses it (record 0284). |
| \`web/index.js\` | The runtime and every atom, for a site that does not use \`generate\`'s list. It holds the behaviours a typical page uses and loads any other when a page names it (record 0282). |
| \`web/server.js\` | Draws a page to HTML on a server, under Node, with the same atoms and drawer, or one composition with \`renderBlockToHtml\`. Also gives \`firstStyles\`, \`fromContentfulRichText\`, \`fontHeadTags\` and \`earlyPress\`. |
| \`web/editor.js\` | \`createBlockDrawer\` and \`valuesHash\`, as \`@inregister/release/editor\`: draws a block to HTML in a browser, for an editor that saves it with a post (record 0170). It starts \`web/draw-block-worker.js\`, a file your site serves. |
| \`web/react.js\` | The React adapter, as \`@inregister/release/react\`: \`ContractProvider\`, \`useQuery\`, \`useQueries\`, \`usePageData\` and \`useName\`. It uses your own React. |
| \`web/mui.js\` | \`followMuiBrand\`, as \`@inregister/release/mui\`: lays a followed brand over a site's MUI theme (record 0099). You hand it your own \`createTheme\`. |
| \`web/gateway.js\` | The gateway a site's own server mounts for sign-in and calls by name (record 0060), as \`@inregister/release/gateway\`. Node only, on your server, never in a page. |
| \`web/core.cjs\`, \`web/index.cjs\`, \`web/server.cjs\`, \`web/react.cjs\`, \`web/mui.cjs\`, \`web/gateway.cjs\` | The same as CommonJS, for Jest and other tools that cannot load an ES module. |
| \`web/*.d.ts\`, \`web/types/\` | Type declarations. \`package.json\` points at them. |
| \`web/${STYLESHEET_FILE}\` | The atoms' stylesheet, as plain CSS. It holds no brand. Your brand comes from your own \`generate\`. |
| \`web/${OLD_STYLESHEET_FILE}\` | The same stylesheet under its name before record 0066. It is here for this release only, so a site that loads it keeps working; load \`${STYLESHEET_FILE}\` instead. |
| \`web/tailwind.css\` | The same look as a Tailwind v4 preset, for a site's own coded atoms: \`@import "${RELEASE.package}/tailwind.css";\`. Every class reads a brand setting. |
| \`cli.mjs\` | The tool: \`check\`, \`generate\`, \`find\`, \`format\` and \`serve\`. |
| \`library/\` | What your definition is built on: the atoms' cards (locked), the settings every brand must give, the ones it may give, and the shared list. |

## Use it

1. Add it as a dependency. From npm it is \`@inregisterai/release\`, installed under the name the code imports, with an exact version:

\`\`\`json
"${RELEASE.package}": "npm:@inregisterai/release@${RELEASE.version}"
\`\`\`

   \`npm install --save-exact ${RELEASE.package}@npm:@inregisterai/release@${RELEASE.version}\` writes that line, and pnpm, yarn and bun take the same spec. A release kept in the site's own folder works too: \`"${RELEASE.package}": "file:./vendor/inregister"\`.
2. Write a definition folder whose \`inregister.json\` names the library: \`"library": "../vendor/inregister/library"\`. The library and the package are then one folder, so the atoms and the core share one runtime. \`generate\` refuses a library that is another version than the installed package.
3. Check it and write out what the web needs:

\`\`\`sh
inregister check definition
inregister generate definition src/inregister
inregister find "download link"
inregister format definition
\`\`\`

4. In the browser, load \`${RELEASE.package}/${STYLESHEET_FILE}\`, then the brand stylesheet \`generate\` wrote, then draw a page. \`${STYLESHEET_FILE}\` needs no CSS framework and brings its own reset. It sits in the \`inregister\` layer and touches only the atoms, so your own CSS and the atoms leave each other alone:

\`\`\`js
const [ir] = await Promise.all([
  import('${RELEASE.package}/core'),
  import('src/inregister/web/blocks.js'),  // the atoms your pages use, written by generate. Same copy as the core
]);
ir.useDefinition(definition);          // the generated web/definition.json
ir.definePage();
const page = document.createElement('ir-page');
page.setAttribute('page', 'press-kit-page');
page.contract = ir.createContractLayer({ state: definition.contract.state, actions: definition.contract.actions, constraints: definition.contract.constraints, plan: definition.plan });
page.content = content;                // content from your content system, shaped as the page's card says
host.append(page);
\`\`\`

Content handed in is checked against the shape on the page's card. What does not fit is said on the console, and the page is still drawn.

Shared state reaches only the places on the page that read it. The page is not drawn again, so nothing flickers. Outside \`ir-page\`, \`drawPage\` gives the same: a handle with \`update(state)\`.

Load \`core.js\` and the atoms in the browser only: atoms are custom elements. To draw on a server, use \`web/server.js\`:

\`\`\`js
const server = await import('vendor/inregister/web/server.js');
const html = server.renderPageToHtml({ definition, page: 'press-kit-page', content });
\`\`\`

The HTML is the page as it first looks, with CSS for layout only the browser can measure. Once the runtime is in the browser, call \`drawPage\` on the page's element with the same options, and it takes the page over with every atom's own element kept.

A site whose server is not JavaScript runs \`inregister draw src/inregister/web/definition.json --port 4180 --follow https://your-registry.example\` beside it, with a key in \`INREGISTER_DRAW_KEY\`, and posts \`{ "page", "data" }\` to \`http://127.0.0.1:4180/draw\` for the same HTML, or \`{ "block", "id", "props", "text" }\` for one composition in a page of your own. It answers this machine only.

## Writing a page or a block

A card's \`composition\` is a list of placed atoms and blocks. Each is written \`{ "name": { ... } }\`.

| Write | It means |
|---|---|
| \`{ "heading": { "rank": 2, "text": "#bio.title" } }\` | An atom with its settings and its words side by side. The atom's card in \`library/atoms/\` says which names it has. |
| \`"@content.bio.link"\` | A value taken from somewhere: \`content\`, \`state\`, \`data\`, \`props\`, \`text\`, or the name given by \`each\`. |
| \`"#bio.title"\` | Words, by their key in \`words/<language>.json\`. Words shown to a person are never typed into a page. |
| \`{ "#logos.download": { "name": "@logo.name" } }\` | Words with their blanks filled. |
| \`{ "@photo.key": "equals", "to": "@state.pressKit.photo" }\` | A value passed through a helper from \`library/helpers.json\`. |
| \`{ "stack": [ ... ] }\` | An atom or block with one slot and no settings takes its children directly. |
| \`"children": [ ... ]\` | The children of an atom or block with one slot, beside its settings. One with several slots names each one. |
| \`"each": "@content.shows as show"\` | Draw it once for each item. |
| \`"when": "@show.link"\` | Draw it only when the value is there. |
| \`"on change": { "pressKit.pickPhoto": { "photo": "@event.value" } }\` | An event asks for a named action. With nothing to hand over: \`"on press": "signup.start"\`. |
| \`{ "outlet": "body" }\` | In a block: where the content placed in its slot goes. |
| \`"\\\\#336699"\` | Plain text that starts with \`@\`, \`#\` or \`\\\\\`. |

A shape, such as a page's \`content.shape\`, is written the same short way:

| Write | It means |
|---|---|
| \`"string"\`, \`"number"\`, \`"integer"\`, \`"boolean"\` | One value of that kind. |
| \`"small | regular | large"\` | One of these values. |
| \`["string"]\` | A list. |
| \`{ "title": "string", "coverWidth?": "number" }\` | An object. \`?\` marks a field that may be left out. |

The long form (\`{ "use": "heading", "props": { ... }, "text": { ... } }\`, \`{ "$bind": "..." }\`, \`{ "type": "string" }\`) is still read, and the two can be mixed. \`inregister format definition\` rewrites every file in the shorthand without changing what it means, and \`--long\` writes the long form. \`generate\` also writes \`registry/card.schema.json\`, a JSON Schema for a card in the shorthand.

## The registry as a service, for AI tools

\`inregister serve definition --out src/inregister\` runs the registry on your machine and speaks MCP, so an AI tool can ask it things and hand it changes. Add it to the project's \`.mcp.json\`:

\`\`\`json
{ "mcpServers": { "inregister": { "command": "node", "args": ["vendor/inregister/cli.mjs", "serve", "definition", "--out", "src/inregister"] } } }
\`\`\`

| Tool | What it does |
|---|---|
| \`find\` | Searches the shared list by what you need, such as "download link". |
| \`get\` | Reads one entry by name. An atom gives its card. A block or a page gives its outline, with an address for every placed atom and block, and then the card. With \`at\`, only the one at that address. |
| \`register\` | Takes a change: small \`edits\` at an address (replace, before, after, append, remove), whole \`cards\`, \`words\`, \`brands\`, \`state\`, \`actions\`, \`calls\`. The change is checked first. One that would add a problem is refused, nothing is written, and the answer says what to do. One that passes is written to the definition and to the generated files. |

With \`--files public\`, every font and picture file is also written to \`public/assets/files/\`, the folder a site serves as it stands.

The files stay the source of truth. The check and a build work the same with no service running.

### Pages as HTML5, and changes as they land

With \`--port\`, the service also answers on this machine only:

| Address | What comes back |
|---|---|
| \`/pages/<page name>\` | The page as a whole HTML5 document, with its stylesheet. \`?lang=es\` and \`?brand=<id>\` pick a language and a brand. \`?live=0\` leaves the script out: plain HTML and CSS. |
| \`/stylesheet.css\` | The resolved stylesheet: the atoms' rules and every brand's settings. |
| \`/state/<key>\` | One piece of state as JSON, with its version. The keys are \`stylesheet\` and \`page:<name>:<language>\`. |
| \`PUT /content/<page name>\` | Content for a page whose content comes from a content system, as JSON, so the page can be drawn. |
| \`/live\` | A web socket. Send \`{ "v": 1, "type": "subscribe", "keys": ["stylesheet", "page:press-kit-page:en"] }\`. Each key's value is sent at once, and again every time a change to the registry alters it. |

A served page subscribes to itself and to the stylesheet, so a change made with \`register\` shows in an open browser tab without a reload.

### Hosting it, and a site that follows it

\`inregister serve definition --public\` is the same service for a host: every address, the port from \`PORT\`, and MCP over HTTP at \`/mcp\`. Anyone may read. Changing anything needs \`Authorization: Bearer <key>\`, where the key is \`INREGISTER_WRITE_KEY\`. Set \`INREGISTER_HOSTS\` to the host names it answers for.

Set it up with its database from the start. What is registered has to be kept somewhere, and many hosts wipe their disk when a service restarts. \`DATABASE_URL\` is a PostgreSQL connection string (the open-source choice), and \`MONGODB_URI\` is a MongoDB connection string with the database name in it. Set one, never both. With one, every accepted change is saved and laid back over the files when the service starts, and \`/health\` answers \`"saved": true\`. Without it the service says so loudly when it starts, and loses every change at its next restart.

A site follows its registry from the browser. It hands over what it was built with, and only what changed is fetched:

\`\`\`js
const layer = page.contract;           // made above, with the plan and the constraints
const stop = ir.followDefinition('https://your-registry.example', {
  built: definition,                   // the generated web/definition.json
  onDefinition: next => (page.definition = next),
  onApp: ({ contract, plan }) => layer.setContract(contract, plan),
  onState: ({ key, value }) => {
    if (key === 'brands') brandStyleElement.textContent = value;
  },
});
\`\`\`

## Rules

- The library's atoms are locked. Their code was checked when this release was made.
- Every brand must set each setting in \`library/brands/required.json\`. The check says which are missing.
- \`library/brands/neutral.css\` is a brand that sets them all: the reader\'s own fonts, plain greys, no files. Copy it to start your own.
- Settings in \`library/brands/optional.json\` may be left out. Each has a default, which a brand gets when it says nothing.
`;
}
