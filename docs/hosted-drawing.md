# Drawing public blocks on another machine

A site whose host has no Node cannot run [the drawing service](server-rendering.md) beside its server. For content that anyone may read, such as the blocks in a published post, the service can run on another machine.

**This waits for a decision.** [Record 0149](decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md) is proposed, not accepted. The service is off unless you start it with `--hosted`. Nobody runs one for you: you run your own.

**If your site's machine has Node, you do not need this.** Run `inregister draw` beside the site. It takes the same requests and nothing leaves the machine.

## Start it

One service is for one project. Run it apart from the registry, behind a proxy that ends TLS:

```sh
export INREGISTER_DRAW_KEY=$(openssl rand -hex 32)
inregister draw web/definition.json --port 4180 \
  --follow https://registry.example.com \
  --hosted draw.example.com
```

| Setting | What it does |
|---|---|
| `--hosted <name>` | The host name the service is asked by. It answers to no other |
| `--listen <address>` | The IP address it listens on. Left out, it is `127.0.0.1`, for a proxy on the same machine. A container host often needs `0.0.0.0` |
| `--follow <address>` | The registry it follows, so an accepted change is in the next block it draws |
| `INREGISTER_DRAW_KEY` | The key your site shows. At least 32 characters. It can only draw |
| `INREGISTER_PROJECT_KEY` | For a project on a hosted registry, to follow it. The service does not start when the two keys are the same, whether or not it follows a registry |

The proxy must:

- send the visitor-facing name on in `Host`,
- set `X-Forwarded-Proto` itself, to say how it was asked,
- be the only way to reach the port, since a caller that comes round it could write that header,
- **limit how often one address may ask, and how many connections it may hold.** The service holds at most 100 connections in all. Someone with no key who fills them keeps your own site out until they end, and only the proxy can tell the two apart. A few asks a second from one address is plenty.

`GET /health` answers `{"ok":true}` without a key, for the host's own check.

## Ask it

`POST /draw` draws one block and answers with its HTML. `POST /draw-blocks` draws up to 50, of one post or of many:

```sh
curl https://draw.example.com/draw-blocks \
  -H "Authorization: Bearer $INREGISTER_DRAW_KEY" -H 'Content-Type: application/json' \
  -d '{
    "public": true,
    "language": "en",
    "blocks": [
      { "id": "post-7-1", "block": "plan-card",
        "props": { "plan": { "id": "solo", "name": "Solo", "features": ["One seat"] } },
        "text": { "chooseLabel": "Choose Solo" } }
    ]
  }'
```

The answer has one entry for each block, in the same order. One that could not be drawn says why, and the others are drawn:

```json
{ "blocks": [{ "id": "post-7-1", "html": "<div ...>" }, { "id": "post-7-2", "status": 400, "error": "The block does not fit its card: props.plan is missing." }] }
```

The fields of a block are in [drawing pages on a server](server-rendering.md#ask-for-a-page). Give every block in an ask an id of its own, such as the post's number and the block's place in it. `partStylesheets` is not taken here.

## Know what to draw again

A brand change is CSS, and touches no HTML you saved. A change to a composition, an atom, a shared word or a picture may. So the answer says what each block was drawn from, and which release drew it:

```json
{ "release": "0.23.0", "blocks": [{ "id": "post-7-1", "html": "<div ...>", "pieces": { "block:plan-card": "5f0c...", "atoms": "91aa...", "library": "...", "assets": "...", "words:en": "..." } }] }
```

1. Save `pieces` and `release` beside the HTML.
2. On a schedule, such as every ten minutes, ask `GET /pieces` with the same key. It answers `{ "release", "pieces" }` with the hash, as it is now, of every piece a block can be drawn from. It names no page and no content.
3. Draw again each block that has a hash that differs, or that is no longer there. Draw them all again when the release differs.
4. When the new HTML is the same as the old, save only the new hashes, and clear no page cache.

`atoms`, `library`, `assets` and `words:<language>` are shared, so a change to one of them marks every block that uses it. Send them 50 at a time.

A server in JavaScript has the same list as `piecesOfBlock(definition, { block, slots }, language)`, from `web/server.js`.

## What your site must do

The service cannot tell a draft from a published post. These are yours to keep:

- **Send a post only when anyone may read it.** Not a draft, a scheduled post, a preview, a private post, or one behind a password or a membership. `"public": true` is where your code says it checked.
- **Send nothing about a visitor.** Draw a name, a basket or a price of their own in the browser.
- **Ask when the post is saved, never while a visitor waits.** Save the HTML with the post and send that.
- **Keep the key on the server.** Never in a page, a theme's script or a repository.
- **Check each answer before you save it.** This is a rule, not advice: see [below](#check-each-answer-before-you-save-it).
- **Put your own words in after.** Name a [place](using-in-a-site.md#blocks-in-a-page-of-your-own) in a slot, and fill it on your side. Your markup never goes to the service.
- **Carry on without it.** When it does not answer, keep the HTML you have. For a new post, send an empty `<div data-ir-block="post-7-1"></div>`, and the browser draws it.

## Check each answer before you save it

What you save goes to every reader, so whoever takes over the service, or the way to it, would write into your pages. Any site that saves an answer checks it first, and keeps the HTML it has when one of these is there:

1. A `script` element.
2. An attribute whose name starts with `on`.
3. An address on another site that the block you sent did not have, in an `href`, `src`, `srcset`, `poster` or `action`, or in a `url()` or `@import` of a style. A path that starts with one `/` is your own. So is a host you list, such as the one your registered pictures come from. An address that starts with `//` is another site's.

The renderer writes neither of the first two. For the third, compare with the addresses in the settings you sent.

Read the answer with an HTML parser. The same letters may be in a post's words, and a search of the text finds those.

## What it refuses

| Status | When |
|---|---|
| `401` | No key, or a wrong one. The same at every address, before the body is read |
| `403` | A request from a browser, for another host name, or not over https |
| `400` | A cookie, no `"public": true`, a field it does not take, a block that does not fit its card, more than 50 blocks, an id given twice. Also a text over 10,000 characters, a list over 200 long, or a block with over 5,000 values in all |
| `404` | A name that is not a composition of the definition |
| `408`, `413` | A body that takes over 10 seconds, or is over 256 KB |
| `429` | Over 600 blocks in a minute, or over 20 seconds spent drawing in one. In a list, the blocks that are left say so in their own places. Also an address refused over 60 times in a minute without the key. That is not logged, and never holds back an ask with the key |
| `500`, `504` | A block that cannot be drawn, comes to over 1 MB, or takes over 2 seconds. An ask starts no new block after 20 seconds |
| `507` | In a list: the blocks before this one came to over 2 MB. Ask for it again |
| `503` | Too many asks are waiting. Ask again |

A new definition from the registry is tried before it is used: each composition drawn lately, up to 32, must still draw from it. When one does not, the last good definition stays, and the log says which one.

It keeps nothing it is sent but the names of the compositions it drew lately, says `no-store` on every answer, and logs a count, a status and a time. The process that draws is given a short list of environment variables, such as `PATH` and `TZ`, so nothing else set on the host reaches it. What is still a risk is listed in [the record](decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md#what-is-still-a-risk). Read it before you run one: above all, whoever takes over the service can write HTML into every site that saves its answers.
