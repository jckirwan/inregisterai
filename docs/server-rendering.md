# Drawing pages on a server that is not JavaScript

A site on PHP, .NET, Ruby, Python or anything else can send a page as finished HTML, with its data in it, before any script runs. It needs no renderer of its own. It asks the release's drawing service, which runs beside it on the same machine and draws with the same code the browser uses.

A server written in JavaScript does not need this. It calls `renderPageToHtml` itself: see [using it in a site](using-in-a-site.md#drawing-on-a-server). The reasons are in [record 0085](decisions/0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md).

```mermaid
flowchart LR
    Registry["The registry<br/>one door, the check"]
    subgraph Machine["The site's own machine"]
        Site["The site's server<br/>PHP, .NET, Ruby"]
        Draw["inregister draw<br/>renderPageToHtml"]
    end
    Browser["The visitor's browser"]
    Registry -- "definition, live" --> Draw
    Site -- "page and data" --> Draw
    Draw -- "HTML" --> Site
    Site -- "HTML and the same data" --> Browser
    Registry -- "definition and brands, live" --> Browser
```

A page is still registered through the door and checked there. The site's server names it and hands it data. It never writes the page's HTML. When a change is accepted, the next page drawn has it, with no new build and no restart.

## Start it

It needs Node 20 or later and the release. Make a key once, and give it to this program and to your server through the environment:

```sh
export INREGISTER_DRAW_KEY="$(openssl rand -hex 32)"
node vendor/inregister/cli.mjs draw src/inregister/web/definition.json --port 4180 --follow https://registry.example.com
```

| Part | What it is |
|---|---|
| The file | The `web/definition.json` that `generate` wrote. Pages are drawn from it until the registry answers |
| `--port` | The port on this machine. There is no option for another address |
| `--follow` | Your registry, or a project's address on one (`https://registry.example.com/p/shop`). It needs `https://`, or `http://` on this machine. Without it, a change needs a new build and a restart. Refused for a [site fixed at build time](using-in-a-site.md#a-site-fixed-at-build-time), whose browser follows none |
| `INREGISTER_DRAW_KEY` | At least 32 characters. It does not start without one |
| `INREGISTER_PROJECT_KEY` | Only to follow a [project](registry.md#projects): the project's key. The program asks the registry for a one-time code with it before every connect. Leave it unset for a shared registry |

Run it as you run your server, under the same supervisor, so it starts again if it stops. In containers, let it share the site's network (`network_mode: "service:web"` in Compose, or the same pod), since it answers on `127.0.0.1` only.

## Ask for a page

`POST /draw` with the key and a JSON body. The body holds what `renderPageToHtml` takes, but for the definition and the route:

| Field | What it is |
|---|---|
| `page` | The page's name. The only one needed |
| `language`, `region` | Such as `fr` and `NZ`. With no `region`, the definition's [default one](definition-format.md#regions). Give the page in the browser the same one, as `<ir-page region="NZ">` |
| `data` | An object: each call's answer, by the names on the page's card |
| `content` | For a page whose content is handed in |
| `state`, `status`, `address`, `partStylesheets` | As in [using it in a site](using-in-a-site.md#drawing-on-a-server) |

For a page of your own with a few blocks in it, such as a post, ask for one composition instead. The answer is what `renderBlockToHtml` gives, and the browser takes it over with `drawBlocks`: see [blocks in a page of your own](using-in-a-site.md#blocks-in-a-page-of-your-own).

| Field | What it is |
|---|---|
| `block` | The composition's registered name |
| `id` | The block's own id, once on the page, such as `post-7-1` |
| `props`, `text` | Its settings and its words, by the names on its card. They are only values: nothing in them is read as a bind or as markup |
| `slots` | For each slot, a list of more blocks (`block`, `props`, `text`, `slots`, `key`) or places for your own content (`{ "place": "words" }`) |
| `language`, `region`, `partStylesheets` | As for a page |

To draw many at once, send `{ "language": "en", "blocks": [ ... ] }` to `/draw-blocks`, up to 50, each with an id of its own. The answer is JSON, `{ "blocks": [{ "id", "html" }] }`, in the same order. One that cannot be drawn has a `status` and an `error` in its place, and the others are drawn. Each one also says what it was drawn from, and `GET /pieces` gives what those are now, so a site that saves HTML [knows what to draw again](hosted-drawing.md#know-what-to-draw-again).

A site whose own machine cannot run this can have public blocks drawn on another one: see [drawing public blocks on another machine](hosted-drawing.md).

A block takes no other field. One that does not fit its card is refused with `400`, which names the setting and never says what was in it.

| Answer | When |
|---|---|
| `200` | The body is the page's HTML |
| `400`, `404`, `405`, `415` | A field it does not take, a block that does not fit its card, data that nests over 100 deep, a page, composition or language the definition does not have, another method, not JSON |
| `401`, `403` | No key or a wrong one; a browser, or another host name |
| `408`, `413` | The body took over 10 seconds, or is over 1 MB |
| `500`, `504` | The page could not be drawn or came to over 8 MB; it took over 5 seconds |
| `503` | Over 32 pages are waiting. Pages are drawn one at a time |

## A client in PHP

This file is run by the tests, as written here:

```php
<?php // draw.php

/** A page's HTML, or null when it could not be drawn. The browser draws the page then, so a visitor still sees it. */
function draw_page(array $options): ?string
{
    $request = curl_init(getenv('INREGISTER_DRAW_URL') ?: 'http://127.0.0.1:4180/draw');
    curl_setopt_array($request, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($options, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . getenv('INREGISTER_DRAW_KEY')],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT_MS => 200,
        CURLOPT_TIMEOUT_MS => 2000,
        CURLOPT_PROXY => '', // Never through a proxy the environment names: the body can hold a visitor's data.
    ]);
    $html = curl_exec($request);
    return $html !== false && curl_getinfo($request, CURLINFO_RESPONSE_CODE) === 200 ? $html : null;
}

/** JSON that is safe inside a script element, whatever a visitor typed. */
function page_json(array $options): string
{
    return json_encode($options, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP);
}
```

And a page that uses it. `current_user()` stands for your own code:

```php
<?php // account.php
require __DIR__ . '/draw.php';

$options = ['page' => 'account-page', 'language' => 'en', 'data' => ['me' => ['name' => current_user()->name]]];
$html = draw_page($options);
header('Cache-Control: private, no-store'); // The page holds a visitor's data, so nothing between may keep it.
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <title>Your account</title>
  <link rel="stylesheet" href="/vendor/inregister/web/ir-atoms.css">
  <link rel="stylesheet" href="/inregister/web/brands.css">
  <style id="brands"></style>
</head>
<body>
  <div id="page"><?= $html ?? '<div></div>' ?></div>
  <script type="application/json" id="options"><?= page_json($options) ?></script>
  <script type="module" src="/page.js"></script>
</body>
</html>
```

`/vendor/inregister`, `/inregister` and `/assets/files` are folders your server serves: see [fonts](using-in-a-site.md#fonts) for the last.

In PHP an empty array is written as a list. Leave `data` out when there is none, or write `(object) []`. Text that is not valid UTF-8, such as a name from an old database, is sent with a mark in place of each bad letter. Without `JSON_INVALID_UTF8_SUBSTITUTE` that one name would stop the page.

## The same in Ruby

These two functions are run by the tests too. The page around them is as in PHP:

```ruby
# draw.rb
require 'json'
require 'net/http'

# Text as valid UTF-8, with a mark in place of each bad letter, all the way down.
def clean(value)
  case value
  when Hash then value.to_h { |name, inner| [name, clean(inner)] }
  when Array then value.map { |inner| clean(inner) }
  when String
    # Bytes with no named encoding, as a database driver may give them, are read as UTF-8.
    text = value.encoding == Encoding::BINARY ? value.dup.force_encoding('UTF-8') : value
    text.encode('UTF-8', invalid: :replace, undef: :replace).scrub
  else value
  end
end

# A page's HTML, or nil when it could not be drawn.
def draw_page(options)
  uri = URI(ENV.fetch('INREGISTER_DRAW_URL', 'http://127.0.0.1:4180/draw'))
  http = Net::HTTP.new(uri.host, uri.port, nil) # nil: never through a proxy the environment names.
  http.open_timeout = 0.2
  http.read_timeout = 2
  http.max_retries = 0
  answer = http.post(uri.path, JSON.generate(clean(options)), 'Content-Type' => 'application/json', 'Authorization' => "Bearer #{ENV['INREGISTER_DRAW_KEY']}")
  answer.code == '200' ? answer.body.force_encoding('UTF-8') : nil
rescue SystemCallError, IOError, Timeout::Error, Net::ProtocolError, Net::HTTPBadResponse
  nil
end

# JSON that is safe inside a script element, whatever a visitor typed.
def page_json(options)
  JSON.generate(clean(options)).gsub(/[<>&]/) { |char| format('\\u%04x', char.ord) }
end
```

## The browser takes the page over

Give the runtime the same options and the same definition, and it adopts every atom's own element and draws none of them again. With `inSteps` the atoms wake over a few short turns first, and the element has `data-ir-drawing` until the page is taken over. Some atoms, such as links, buttons and text fields, still draw their own inside once more as they wake, as they do over any page a server drew. The definition is the registry's, as it is for the drawing service. The built one is for when the registry does not answer:

```js
// page.js
import * as ir from '/vendor/inregister/web/index.js';

// A visitor's words can give another element the same id, so ask for the script itself.
const options = JSON.parse(document.querySelector('script[id="options"]').textContent);
const target = document.querySelector('div[id="page"]').firstElementChild;
// What the site was built with. The registry's copy is compared with it, so only what changed is fetched.
const built = await (await fetch('/inregister/web/definition.json')).json();
ir.useDefinition(built);

// Actions and shared state. Add `client` when an action calls your backend.
const layer = ir.createContractLayer({
  state: built.contract.state,
  actions: built.contract.actions,
  calls: built.contract.calls,
  constraints: built.contract.constraints,
  plan: built.plan,
});
layer.enter(options.page);

let definition = built;
let drawn;
const draw = () => {
  drawn = ir.drawPage(target, { ...options, inSteps: true, definition, state: layer.state.get(), onAction: request => layer.run(request) });
};
layer.state.subscribe(state => drawn?.update(state));

ir.followDefinition('https://registry.example.com', {
  built,
  onInStep: draw, // the registry holds what was built
  onDefinition: next => {
    definition = next; // it holds something newer
    draw();
  },
  onApp: ({ contract, plan }) => layer.setContract(contract, plan),
  onState: ({ key, value }) => {
    if (key === 'brands') document.querySelector('style[id="brands"]').textContent = value;
  },
});
setTimeout(() => {
  if (drawn === undefined) draw();
}, 1500);
```

The page waits for the registry before it draws, so what the server drew is not redrawn from an older definition. `onInStep` is called when the registry holds exactly what was built, and `onDefinition` when it holds something else. The built definition is loaded on every visit, so let the browser cache it. If the two definitions differ, for the moment a change is on its way, the page is drawn once from the newer one, and what a person typed is kept.

See [following a registry live](using-in-a-site.md#following-a-registry-live) and [sign-in and the gateway](sign-in.md) for the rest.

### HTML that was saved or changed since

Saved HTML can be old, or changed on its way. When the runtime takes a page over, it leaves the page as it would have drawn it:

- On an atom's own tag it takes off what neither the atom nor the page drawer wrote: a setting the page did not give, a class, a style, any other attribute, and above all a handler such as `onclick`. A handler on an element inside an atom goes too.
- It takes out an element, or words, beside the ones the page put in an atom's slot, in a part, or at the top of the page. A `<style>` there goes too, the server's own among them, whose rules no longer apply. An element wrapped round an atom goes, and the atom stays.
- What a site puts in [a place of its own](using-in-a-site.md) (`data-ir-place`) is the site's. Nothing in it or on it is touched, a handler too. The page says which places it has. An element that only carries the mark is not one, and it loses its handlers and the mark.
- A company's own atom keeps what it may have written on its tag, since the runtime cannot tell. It loses handlers, and settings the page did not give. An element added among what it holds stays.
- An atom that a behaviour may write on, such as a tab or a named part, keeps a `role`, an `aria-` name, `hidden` and the like. An element added inside what an atom draws for itself, such as a button's own `<button>`, is the atom's to put right, and not every atom does.

This happens as the page wakes. It is not a filter for HTML you do not trust: a handler in the HTML works until then, and a script in it has run. Clean such HTML before you send it.

Every `<` and `>` in an attribute's value is written as `&lt;` and `&gt;`, so a filter that ends a tag at the first `>`, as some content systems' do, keeps each tag whole.

## When it is down

- **The drawing service.** `draw_page` gives `null` within its time limit, the page goes out with an empty element, and the browser draws it. Never hold a page back for it.
- **The registry.** The service keeps the last good definition and tries again by itself. A new definition is first tried in a process of its own, with no visitor's data: the pages lately drawn must draw from it, or it is not taken and the log says so. A trial that dies or runs out of time is made once more. If that ends the same way, the log says it could not be tried, and it is tried again the next time the registry sends it. After a restart with no registry it draws from the built file.

## A visitor's data

**Everything in `data` reaches the browser as JSON, whether the page shows it or not.** The browser needs it to take the page over, and anyone can read it in the page's source. So send only what the page shows: a name, never the whole record it came from. The same is true of `content` and `state`.

The body can hold what only one visitor may see, so the service is closed and nothing opens it:

- It listens on `127.0.0.1` only. Every request needs the key. One from a browser is refused, whatever key it shows.
- It keeps no page, and every answer says `no-store`.
- It logs a page's name, a status and a time. It never says why a drawing failed, since the reason can quote the data. To find out, draw the same page in a browser, whose console names each field that does not fit.
- The process that draws may fill 512 MB of memory. A page that needs more fails with `500`, and the next one gets a new process.
- If the service itself is ended, the process that draws sees it within about a second and stops.
- The one thing it connects to is the registry it follows, and it sends that only the key name `definition`.

Your part: keep the key out of the repository, do not put the service behind a public proxy, and send `Cache-Control: private, no-store` with a page that holds a visitor's data. Never send a visitor's data to a registry. A page with none may be kept in your server's own cache for a short time.

## What it does not do

- It draws the release's atoms, the compositions and the pages, a composition by itself among them. A site's own coded atoms are not in a release's drawing process, which runs no code of a site's own. A server that runs JavaScript can draw them with `web/server.js`: see [on a server](blocks-guide.md#on-a-server).
- One page is drawn at a time. A usual page takes well under a tenth of a second. A very large one, such as a showcase of every atom, takes one to two seconds.
