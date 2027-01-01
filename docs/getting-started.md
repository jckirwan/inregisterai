# Getting started

This takes about ten minutes. You will install the project, run the check, ask the shared list a question, then start the registry, hand it a change from outside and watch the page update with no reload.

You need [bun](https://bun.sh). Everything here runs from the top folder of the repository. On Windows, see [Windows](windows.md) for the PowerShell form of each command.

## 1. Install

```sh
git clone git@github.com:jckirwan/inregisterai.git
cd inregisterai
bun install
```

## 2. Run the check

The check reads the whole definition and refuses it if any rule is broken.

```sh
bun run check
```

On a clean checkout it ends with:

```text
Check passed: 0 errors, 0 warnings.
```

Now lay a mistake on top of it. This one is a page that asks for a block called `primary-button`, which does not exist:

```sh
bun run check:mistake examples/mistakes/hand-rolled-button.json
```

```text
With examples/mistakes/hand-rolled-button.json: An AI tool was asked for a welcome page and invented its own "primary-button" when a button already exists.

Shared list and structure

  IR101  error  "welcome-page" uses a block called "primary-button", which is not in the shared list.
         where: examples/mistakes/hand-rolled-button.json: composition[0].slots.main[1]
         fix:   Use a block that already exists. The closest are "button" (Starts an action when pressed), ...

Check failed: 1 error, 0 warnings. The definition is refused until the errors are fixed.
```

The check refuses, says where, and says what to use. The exit code is 1. The files in `definition/` are not changed. The mistake is laid on top in memory. There is one for each kind of mistake in `examples/mistakes/`, listed in [its README](../examples/mistakes/README.md).

## 3. Ask the shared list

The shared list is every block, composition and page there is. Write it out, then search it:

```sh
bun run generate
bun run find modal
```

```text
dialog  (block, composition)
  A window over the page that must be dealt with before going on. It has a title, words that describe it, a close button, a body and a footer for its actions. ...
  also called: modal, modal-dialog, popup
  drawn by:    web
  ...
```

The dialog is a composition: it is made of an overlay, a heading and a close button, with behaviours. `find` also lists the atoms and behaviours it is made of, after it (cut here). Each result has its own page of settings, words and slots.

`find` matches names, other names and purposes. For something that was left out on purpose, it says why:

```sh
bun run find hover-card
```

```text
"hover-card" is left out on purpose. Content that shows only when the pointer rests on something cannot be reached by keyboard or by touch, and it vanishes when a person moves toward it or magnifies the screen.
  instead: Open the content from a button that a person presses, so a keyboard, a finger and a pointer all reach it the same way. The popover recipe does this, and its openonhover also opens it under a resting pointer.
  use:     popover
  ...
```

## 4. See the demos

```sh
bun run demo:react     # http://localhost:4301
bun run demo:plain     # http://localhost:4302
```

Both draw the same pages from the definition. Use the bar at the top to switch brand, language and width. Stop a demo with Ctrl-C.

## 5. Start the registry on a copy

The registry writes accepted changes to the definition files it serves. So do not point it at `definition/`. Make a copy first. Put the copy in the top folder of the repository, because the sample's `inregister.json` finds the blocks registered from outside with `../registered`.

```sh
cp -R definition definition-copy
bun run serve definition-copy --out generated --port 4320
```

```text
InRegisterAi registry for Sample company: 127 entries.
Pages are served at http://127.0.0.1:4320/ and changes are sent on ws://127.0.0.1:4320/live.
```

Leave it running in this terminal. It stops when its standard input closes, which is how an AI tool ends it, so do not start it in the background with the input closed. See [troubleshooting](troubleshooting.md#the-registry-starts-and-then-stops-at-once).

In a second terminal, check that it is up:

```sh
curl http://127.0.0.1:4320/health
```

```json
{"ok":true,"version":1,"release":"0.0.0","saved":false}
```

`version` is the registry's version. It goes up by one with each change it accepts. `saved: false` is right here: saving to a database is only for a hosted registry (see [the registry service](registry.md#storage)).

Open <http://127.0.0.1:4320/pages/how-it-works-page> in a browser. Leave the tab open.

## 6. Hand it a change over MCP

The service speaks MCP over HTTP at `/mcp`. In a real setup an AI tool does the talking (see [AI tools](ai-tools.md)). Here you will do it by hand with `curl`, so you can see the messages.

First a change the check will refuse. It sets a button's text colour to nearly the same colour as the button itself:

```sh
curl -s -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  http://127.0.0.1:4320/mcp -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"register","arguments":{"brands":{"a":{"--button-text":"#c2185b"}}}}}'
```

```text
Refused. Nothing was written.
- IR505 brands/a.css: --button-text on --button-surface: In brand "a", "--button-text" (#c2185b) on "--button-surface" (#2447F9) has a contrast of 1.07. The least allowed is 4.5. A button's label must be readable on the button. Fix: Pick a darker or lighter colour for one of the two, until the contrast is at least 4.5.
```

(The real answer wraps the text in a JSON envelope. The part above is the tool's `text`.) Nothing was written, and the version did not change.

Now a change that passes. It adds a line of words in all three languages, and places a text block after the page's intro line:

```sh
curl -s -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  http://127.0.0.1:4320/mcp -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"register","arguments":{
    "words":{"en":{"docs.hello":"Hello from the registry"},"es":{"docs.hello":"Hola desde el registro"},"fr":{"docs.hello":"Bonjour depuis le registre"}},
    "edits":[{"card":"how-it-works-page","at":"0.0.0.0.1","after":{"text":{"tone":"muted","text":"#docs.hello"}}}]}}}'
```

```text
Accepted. The registry is at version 2. Wrote pages/how-it-works.json, words/en.json, words/es.json, words/fr.json.
```

Look at the browser tab. The line "Hello from the registry" is on the page. You did not reload it.

Where did `0.0.0.0.1` come from? The `get` tool shows a page as an outline, one placed block per line with an address. The agent reads that, then edits at an address:

```sh
curl -s -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  http://127.0.0.1:4320/mcp -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get","arguments":{"names":["how-it-works-page"]}}}'
```

```text
how-it-works-page (pages/how-it-works.json)
Explains how the system works, step by step, with a live example for each step.
As HTML5: http://127.0.0.1:4320/pages/how-it-works-page
Outline:
0  page-shell
  0.0  band  {"tone":"strong"}
    0.0.0  container  {"max":"xl"}
      0.0.0.0  stack  {"gap":5}
        0.0.0.0.0  heading  {"rank":1,"size":"display","text":"@content.title"}
        0.0.0.0.1  text  {"size":"lede","text":"@content.intro"}
  ...
```

## 7. Watch the messages the page receives

The page you opened listens on a WebSocket. You can listen too. Save this as `watch.ts` somewhere outside the repository, and run it with `bun watch.ts`:

```ts
const socket = new WebSocket('ws://127.0.0.1:4320/live');
socket.onopen = () => socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['stylesheet', 'page:how-it-works-page:en'] }));
socket.onmessage = event => {
  const message = JSON.parse(String(event.data));
  console.log(message.type, message.key, 'version', message.version, message.value.length, 'chars');
};
```

With the script running, change a brand colour from the second terminal:

```sh
curl -s -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  http://127.0.0.1:4320/mcp -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"register","arguments":{"brands":{"a":{"--palette-blue":"#c2185b"}}}}}'
```

This is what the script printed when this was run:

```text
state stylesheet version 1 281104 chars
state page:how-it-works-page:en version 1 65111 chars
state stylesheet version 2 281104 chars
```

The first two lines are the values the socket sends at once on subscribing. The third is the change. Only the stylesheet changed: the page's HTML does not hold a colour, so its version stayed at 1. That is the point of keeping every colour as a brand setting. The full list of messages is in [the registry service](registry.md#the-live-socket).

## 8. Clean up

Stop the registry with Ctrl-C, then remove the copy:

```sh
rm -rf definition-copy
```

Your real `definition/` was never touched. `generated/` is rebuilt by `bun run generate` and is not committed.

## Start an empty definition

Step 5 copies the whole sample, which is the way to look around. A definition of your own starts empty, on the product's base, with the one brand the product ships. That brand is neutral: your reader's own fonts, plain greys, no files to fetch ([0132](decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)).

Build the release, which carries the atoms, the base and the neutral brand. Then make three files:

```sh
bun run release
mkdir -p my-definition/brands my-definition/words
cp dist/release/library/brands/neutral.css my-definition/brands/neutral.css
echo '{}' > my-definition/words/en.json
cat > my-definition/inregister.json <<'JSON'
{
  "name": "My site",
  "brands": ["neutral"],
  "defaultBrand": "neutral",
  "brandNames": { "neutral": "Neutral" },
  "languages": ["en"],
  "defaultLanguage": "en",
  "rightToLeft": [],
  "targets": ["web"],
  "library": "../dist/release/library"
}
JSON
node dist/release/cli.mjs check my-definition
```

```text
Check passed: 0 errors, 0 warnings.
```

It has no pages, no words and no brand of anyone else's. Change `brands/neutral.css` to make it yours, and add pages with `register` or by hand. Delete the folder when you are done:

```sh
rm -rf my-definition
```

## Where next

- To use the blocks in your own site: [using it in a site](using-in-a-site.md).
- To move a site you already have: [migrating from a scan](migrating.md#two-steps), two commands. It can keep its own API tool ([recipes](recipes.md#api-and-sign-in-recipes)) and sign-in provider ([sign-in](sign-in.md#sign-in-recipes)).
- To understand the words used here: [concepts](concepts.md).
- To connect Claude Code or Cursor to the registry: [AI tools](ai-tools.md).
- To run a registry for other people: [self-hosting](self-hosting.md).
