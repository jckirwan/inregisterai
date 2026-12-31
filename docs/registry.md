# The registry service

The registry is the one door a change goes through. It holds a definition, checks each change against the rules before anything is written, writes accepted changes to the definition files, and sends each one to everyone subscribed. It speaks MCP to AI tools, serves pages over HTTP, and pushes state over a WebSocket.

The code is in `packages/service`. For the picture, see [architecture](architecture.md). To run one for other people, see [self-hosting](self-hosting.md).

## Running it

From this repository:

```sh
bun run serve [definitionDir] [--out <generatedDir>] [--files <servedDir>] [--port <number>] [--public]
```

From a release, under Node 20 or later:

```sh
node dist/release/cli.mjs serve [definitionDir] [--out <generatedDir>] [--files <servedDir>] [--port <number>] [--public]
```

| Argument | What it does |
|---|---|
| `definitionDir` | The definition folder to serve. Defaults to `definition`. The registry writes accepted changes into it |
| `--out <dir>` | Write the generated files to this folder when the service starts, after every accepted change, and when a file of the definition changed by hand is next read. They are what `generate` writes, so a site's own atoms are in `web/registered.ts`. Without it, no generated files are written by the service |
| `--files <dir>` | With `--out`, also write every font and picture file to `<dir>/assets/files/`, for a site that serves a folder as it stands, such as `public/` |
| `--port <n>` | Also serve pages over HTTP and open the WebSocket, on this port. `0` takes any free port. A number outside 0 to 65535 is refused. In `--public` mode the port is `--port`, else the `PORT` variable, else any free port |
| `--public` | Run as a hosted service. See below |

An unknown option stops it with `Unknown option --x.` and exit code 2.

### Three ways to run

**Local, with `--port` (for you and your tools).** Listens on `127.0.0.1` only. Answers a request only if its `Host` is `localhost`, `127.0.0.1` or `[::1]` and any `Origin` is local too. Anyone on the machine who can reach the port can change the definition, so this is for your own machine. MCP is served at `/mcp`, and also on standard input and output.

**Local, without `--port`.** Speaks MCP on standard input and output only, for an AI tool that starts it as a child process. It stops when its input closes. That is why running it in the background with no input makes it stop at once (see [troubleshooting](troubleshooting.md#the-registry-starts-and-then-stops-at-once)). Everything said to a person goes to standard error, because standard output carries only the protocol.

**`--public`.** A hosted service. No standard input. Listens on every address (`0.0.0.0`), over plain HTTP (put HTTPS in front of it, as the Caddy proxy in `deploy/` does). Anyone may read. Changes need a sign-in or the write key. Database and sign-in settings are read from the environment only in this mode.

### It is a long-lived process

The registry is one process that stays up. It keeps every subscriber's socket open, holds the current definition and its version in memory, and starts a drawing child (`draw-worker`) that it talks to for as long as it runs. That is why it cannot live in a serverless route or function, where each request may run on a fresh instance that is gone a moment later: a socket would drop, a second instance would not see the first one's changes, and the drawing child would start again each time. Run it where a process can stay up (a small server, a container, a host such as Render), and run one replica. A site on a serverless host is fine: the site follows the registry over `/live`, and only the registry needs a place to stay running.

## Environment variables

All are read in `packages/service/src/serve.ts`, and only with `--public`, except the two for the trial of a brand colour, which a local registry with `--port` reads too.

| Variable | What it does |
|---|---|
| `PORT` | The port, when `--port` is not given |
| `INREGISTER_HOSTS` | Host names the service answers for, separated by commas. A request for another name gets `403`. It also makes the service's public address `https://<first name>`, which sign-in needs. Without it only this machine is answered. `/health` is always answered |
| `RENDER_EXTERNAL_HOSTNAME` | Added to the host names. Render sets it |
| `INREGISTER_WRITE_KEY` | A key for scripts and CI. Sent as `Authorization: Bearer <key>`. Recorded as the writer `write-key`. Leave empty or unset to turn it off |
| `INREGISTER_BACKEND_KEY` | The backend's own key for `POST /changed`, and for nothing else. Unset, which is the default, means the route answers `404`. See [the backend's change signals](#the-backends-change-signals) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | The GitHub OAuth app. Both must be set to turn sign-in on |
| `INREGISTER_WRITERS` | GitHub logins that may write, separated by commas, in any letter case. An entry may be `login:id` (such as `alice:12345`) to also require that account number. Read once at start: to revoke someone, remove them and restart |
| `DATABASE_URL` | Where to keep accepted changes and sign-ins. The scheme picks the store: `postgres://` or `postgresql://`, `mongodb://` or `mongodb+srv://`, `sqlite:<path>`, `file:<folder>`. See [storage](#storage) |
| `MONGODB_URI` | A MongoDB address, as before. Setting both this and `DATABASE_URL` is an error and the service will not start |
| `INREGISTER_STORE_MODULE` | A module of your own that opens the stores, for any other database. `DATABASE_URL` is handed to it with any scheme. See [storage](#storage) |
| `INREGISTER_TOKEN_KEY` | A key of your own, 32 random bytes in base64 (`openssl rand -base64 32`). With it, and a database, the tokens [the registry's gateway](sign-in.md#no-server-the-registrys-gateway) holds are kept there too, sealed, so a restart does not lose them. Not set, they are held in memory only. A value of any other shape stops the start. See [the gateway's tokens](#the-gateways-tokens) |
| `INREGISTER_MAX_ASSET_BYTES` | The most a font file uploaded to `PUT /assets/files` may be, in bytes. Default 2097152 (2 MB). A value that is not a whole number above zero is said in the log and the default is used |
| `INREGISTER_MAINTAINERS` | Who may change `state/tiers.json` and `locks.json`, and name a project's owners, as `login:id` entries separated by commas, such as `alice:12345` (the number is the GitHub account number). Both must match, so a renamed or reused login gets nothing, and an entry with no number matches no one. Each is also a writer. Read at each change |
| `INREGISTER_BEHIND_PROXY` | `1` when a proxy sits in front of the service and adds the caller's address as the last `X-Forwarded-For` entry, which projects then use to count a caller's tries. It also tells sockets of one client from another. Off by default: with no proxy, that header is written by the caller and is not trusted. Render and the `deploy/` Caddy setup both put a proxy in front |
| `INREGISTER_TRIAL_BRAND`, `INREGISTER_TRIAL_SETTINGS` | The brand, and the settings of it, that anyone may try at `/try/brand`. Both unset, which is the default, means the route answers `404`. See [the trial](#the-trial-of-a-brand-colour) |
| `INREGISTER_PROJECTS` | `1` turns on projects: a registry of its own for each team, on this service. See [projects](#projects) |
| `INREGISTER_MAX_PROJECTS` | The most projects. Default 20 |
| `INREGISTER_PROJECT_MAX_BYTES`, `INREGISTER_PROJECT_MAX_FILES` | The most a project may hold, in bytes and in files. Defaults 8388608 and 1000 |
| `INREGISTER_PROJECTS_DIR` | Where projects keep their working copies. Default a temporary folder. They are made again from the database at every start |
| `INREGISTER_LIBRARY` | The release's library folder, which a project is built on. Default `library/` in the release, or `dist/release/library` |
| `INREGISTER_BUILD_HOOK` | A web address called with `POST` after accepted changes, so the site builds again |

## Routes

All answers are `no-store`, except a font file, an owner's code and the [WordPress files](wordpress.md#from-a-registry) (see below). On a hosted service, public answers carry `access-control-allow-origin: *`.

| Route | Method | What it does |
|---|---|---|
| `/health` | GET | `{"ok":true,"version":1,"release":"0.0.0","saved":false}`. When the definition fails the check it answers `503` with `ok: false`, `problems` (how many errors) and `reason` (the first one, with its code), so a host's health check and the deploy workflow stop before the site follows it. `version` is the registry's version, `release` is the product release (`0.0.0` when run from source, as in this example, and the release's own version, such as `0.7.0`, when run from a release), `saved` says whether changes are kept somewhere that outlasts the process. `commit` is the commit the service was built from, when the host gives it (`RENDER_GIT_COMMIT` on Render, or `INREGISTER_COMMIT`); the deploy workflow waits for it before it deploys the site. Answered before the host is checked, so a host's own health check works. A hosted registry that is [not taking something](#what-fails-the-check-is-not-sent) adds `held`, with `reason` and `problems`, and stays `200`: what it serves passes |
| `/` | GET | An index of every page, linked |
| `/pages/<name>` | GET | One page as a whole HTML5 document, with its stylesheet. `?lang=es` picks a language, `?brand=b` a brand (an unknown brand is `404`), `?region=NZ` one of the definition's regions (another is `404`; left out, the default one), `?live=0` leaves out the script that follows changes. The `<title>` is the page's first rank 1 heading and the site's name |
| `/stylesheet.css` | GET | The `stylesheet` key as CSS. It holds the site's screen widths, where `screens` moves one ([0220](decisions/0220-a-site-says-where-each-screen-step-starts.md)) |
| `/wordpress/<file>` | GET, HEAD | One file of the `wordpress` target as JSON, such as `/wordpress/blocks.json`. `/wordpress/index.json` lists every file with its hash. Each answer has an `ETag` and `cache-control: no-cache`, and `If-None-Match` with that tag is answered `304`. `404` when `inregister.json` does not name the `wordpress` target, and for any name the list does not have ([0189](decisions/0189-a-registry-serves-the-wordpress-files.md)) |
| `/state/<key>` | GET | One key as JSON: `{"key", "version", "value"}`. `404` for a key that names nothing. A `changed:` key is answered but not kept: the service holds one only while a socket follows it. One client address (an IPv6 address counts as its /64) may follow 20 at once, and start 600 new follows a minute, a read here counting as one; a further follow is refused with an error message, and a further read with `429`. The service holds 1000 in all: a key no socket follows is let go first, and when every one is followed a new follow is refused, so no one loses a key they follow |
| `/content/<page>` | PUT | Content for a page whose content comes from a content system, as JSON up to 2 MB. Needs a writer. `401` otherwise. It gets the check a `register` of the same content would get: `422` with each problem and its fix, and nothing is sent. See [what fails the check](#what-fails-the-check-is-not-sent) |
| `/assets/files` | PUT | Stores one font or image file. The body is the raw bytes. Needs a writer (`401` otherwise). Answers `201` with `{"file":"<sha256>","url":"/assets/files/<sha256>.<type>"}`, or `200` with the same answer when these bytes were already stored. See [font files](#font-files) and [image files](#image-files) |
| `/assets/files/<sha256>.<type>` | GET, HEAD | A stored font or image file, as bytes. The type is `woff2`, `png`, `jpg`, `webp`, `avif` or `svg`. `404` for a hash that is not stored, for a type the file was not stored as, and for any name that is not 64 lower case hex letters and a type |
| `/projects` | GET, POST | Only with projects on. `GET` lists project names, for any writer of the shared registry. `POST {"name":"acme"}` is for the write key or a signed-in maintainer (`INREGISTER_MAINTAINERS`) only: any other writer gets `403`, and the log says who made it. It makes one and answers `201` with its `key` (shown once), `url` and `mcp` address. A name is 3 to 40 lower case letters, digits and hyphens. `422` for a bad name, `409` for a taken one, `429` over the limit |
| `/projects/<name>/key` | POST | The write key or a signed-in maintainer gives a project a new key. The old key stops working at once |
| `/projects/<name>/owners` | GET, PUT | A project's owners. `GET` shows them to the write key or a signed-in maintainer. `PUT {"owners":["alice:12345"]}` sets the whole list, and `[]` takes every owner off: for a signed-in maintainer only. The write key gets `403`. Each owner is a GitHub login and account number; `422` for one with no number. See [a project's owners](#a-projects-owners) |
| `/p/<name>/live-ticket` | POST | A ticket for the project's `/live` socket, for a caller who shows the key or signs in as one of its owners. See [projects](#projects) |
| `/p/<name>/...` | any | One project: every route on this page, under its own address. Every request needs the project's key as `Authorization: Bearer <key>`, or the sign-in of one of its owners, even to read. `401` for a wrong key, a sign-in that is not an owner, and a project that does not exist, all alike. See [projects](#projects) |
| `/mcp` | POST and the rest | The MCP server over streamable HTTP |
| `/live` | WebSocket | Subscribers. See below |
| `/changed` | POST | The backend says a call's data changed, with the version it now has. Needs the backend key. See [the backend's change signals](#the-backends-change-signals) |
| `/backend/<path>` | any | The stand-in backend: each call's canned answer from `contract/mock/<call>.json`, matched by the call's own method and path. `404` when there is none. Nothing sent to it is kept |
| `/try/brand` | POST, DELETE | A trial of a brand colour, open to anyone. Off by default: `404`. See below |
| `/register`, `/authorize`, `/authorize/decision`, `/token`, `/oauth/github/callback`, `/.well-known/oauth-*` | | Sign-in. Only on a `--public` service with GitHub sign-in set. See below |

Any other path is `404`. Methods other than GET and HEAD are `405`, except where the table says.

### Font files

A font is two things. The file, which is bytes, is stored first. The entry, which is text, goes through `register` like everything else and names each face by the hash of its file. The bytes go up over HTTP with the write key, or in the `files` part of the MCP `register` tool, which goes through the same door ([0036](decisions/0036-fonts-follow-the-site-and-files-go-through-register.md)).

```sh
curl -X PUT https://registry.example/assets/files \
  -H "Authorization: Bearer $INREGISTER_WRITE_KEY" -H "Content-Type: font/woff2" \
  --data-binary @figtree-latin.woff2
```

What the door does with a file:

- Only WOFF2 gets in. The first four bytes must be `wOF2` and the file must be readable as a font: its structure holds together and it has the tables a browser needs. It need not hold the letters a to z, so a font of any script (Latin extended, Cyrillic, Greek, Vietnamese) gets in. A file that unpacks to more than 32 MB is refused. Anything else (a renamed TTF, an HTML file, an empty body) is refused with `415`, and nothing is stored.
- A file is at most 2 MB, or `INREGISTER_MAX_ASSET_BYTES`. A body that says it is longer is refused with `413` before a byte is read. One that does not say is counted as it arrives and refused at the limit, so the service never holds more than the limit.
- The file is kept as `assets/files/<sha256>.woff2`, where the name is the SHA-256 of its bytes. The same bytes sent twice are stored once. A new file raises the registry's version by one and is saved to the database like any accepted change (as base64, in the same store, so no store needs to change). The name is never taken from the caller.
- A font entry that names a file that is not stored is refused by the check, so a site never gets a broken `@font-face`.

What `GET` and `HEAD` answer, and why:

| Header | Value | Why |
|---|---|---|
| `content-type` | `font/woff2` | Only this type is ever served, whatever was sent |
| `x-content-type-options` | `nosniff` | A browser may not guess another type |
| `cache-control` | `public, max-age=31536000, immutable` | The address holds the hash of the bytes, so the file at it never changes. A new font is a new address, and browsers and CDNs keep the old one for a year without asking |
| `access-control-allow-origin` | `*` | Fonts are public brand assets, and a browser loads a font from another origin only with CORS. The registry writes font addresses as absolute addresses on its own origin when it knows its public address (the first of `INREGISTER_HOSTS`, or the host Render gives it), and a page drawn for another origin carries a `preconnect` to it. So a site that does not proxy `/assets/files/` loads its fonts from the registry, and CORS allows it. A site may instead proxy `/assets/files/` to keep fonts on its own origin. When the registry knows no public address (only this machine is answered), the addresses stay relative and the site must proxy |

Font files are answered after the host check, like every other page, so a hosted registry answers for its own host names only. A site on another origin reaches them by the registry's host name.

### Image files

An image is two things, like a font. The file goes up over HTTP, the same way. The entry goes through `register` as `assets.images`. A page never names the file. It names the image.

```sh
curl -X PUT https://registry.example/assets/files \
  -H "Authorization: Bearer $INREGISTER_WRITE_KEY" --data-binary @logo.svg
```

- What a file is, is found from its bytes, never from its name or its `content-type`. PNG, JPEG, WebP, AVIF and SVG get in. A web page, a font renamed `.png`, an empty body or anything else is refused with `415`, and nothing is stored. The same size limit applies as for fonts.
- An SVG is read as a short list of drawing elements and attributes. It is refused, never cleaned, if it has a `<script>`, a `<style>`, a `<foreignObject>`, an event attribute such as `onload`, a link or `url(...)` that points anywhere but a part of itself (`#id`), a DOCTYPE, an entity or a CDATA section. The `415` answer names the first reason. The check holds the same line for a file already stored (IR820).
- The file is kept as `assets/files/<sha256>.<type>`. `GET` answers it with its own type, the same year-long `immutable` cache, `nosniff` and `access-control-allow-origin: *`. An SVG is also answered with `content-security-policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`, so a drawing opened on its own can do nothing but draw.
- The entry is `assets/<name>.json`: `variants.default` (a `file`, a `width` and a `height`), a variant for each brand that has its own picture, `alt` (the key of a shared word, so it has every language) or `decorative: true`, and a `licence`. A brand without its own picture shows `default`.
- A swapped logo is a new entry with a new file: the `definition` key changes, and every site that follows it redraws the page with the new address. The brand stylesheet changes too when a brand gains or loses a picture of its own.

### The trial of a brand colour

A visitor may try a colour before anyone signs in. It is **off by default**: `/try/brand` answers `404` until the owner of the registry names the brand and the settings that may be tried, with two environment variables. Both are needed. They are read with `--public` and on your own machine with `--port`.

```sh
INREGISTER_TRIAL_BRAND=a
INREGISTER_TRIAL_SETTINGS=--palette-blue     # more than one, separated by commas
```

`POST /try/brand` with `{"settings":{"--palette-blue":"#2447f9"}}` runs the real check with nothing written. When the colour passes, the answer is `{"accepted":true,"message":"","css":"..."}`. The `css` is a small rule that lays the colour over that brand, and only the page that asked puts it in. **The registry keeps nothing and sends nothing to followers**, so no one else sees it. `DELETE` answers with an empty `css`, for the page to take the colour out again. Each try stands alone: send every colour that should show.

Each value is a colour written as `#rrggbb`. A refusal is `422` with the check's problems. At most 30 tries a minute per address (`429` over that). A definition with no brand of that name answers `404`. Projects have no trial.

The sample's landing page asks for `--palette-blue` of brand `a`, so set the two variables above to see its demo. The demo app keeps the `css` of the answer in the `trial.css` value of its state and puts it in the page.

## Projects

[Decision 0025](decisions/0025-a-hosted-registry-holds-projects.md). The shared registry is one definition. With `INREGISTER_PROJECTS=1` on a `--public` service, each team gets a project: a registry of its own, built on the release's library, with its own saved changes and its own key.

```sh
curl -X POST https://registry.example/projects -H "Authorization: Bearer $INREGISTER_WRITE_KEY" -d '{"name":"acme"}'
# { "name": "acme", "key": "...", "url": "https://registry.example/p/acme", "mcp": "https://registry.example/p/acme/mcp" }
```

Point an AI tool at the `mcp` address with the project key as its bearer token. `find`, `get` and `register` work as on the shared registry, and `register` goes through the same check. Because a project is built on the release, `find` returns the release's blocks and the project's own, never a block the release cannot draw. A project cannot see or change another project, or the shared registry. The key is kept as a hash, so keep the one you are given.

What to know:

- A new project starts from the product's neutral brand, `library/brands/neutral.css` in the release, not from a brand of the shared registry. A project made before that keeps the brand it started from, copied from the shared registry at each start ([0132](decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)).
- A project's pages are fetched with its key, by a build. A browser cannot send the key, so the page viewer at `/p/<name>/pages/<page>` is for tools, not people. A browser follows the `/live` socket with a ticket: `POST /p/<name>/live-ticket` (key in the `Authorization` header) answers `{"ticket":"...","expiresIn":30}`, and the socket is opened at `/live?ticket=<ticket>`. A ticket works once, for its own project, for 30 seconds. The key itself is never accepted in an address. A site does not put the key in a page: its own gateway asks for the code ([following a project](using-in-a-site.md#following-a-project)).
- A project holds at most `INREGISTER_PROJECT_MAX_BYTES` (default 8 MB) and `INREGISTER_PROJECT_MAX_FILES` (default 1000). A change past either is refused and writes nothing.
- Projects are saved in the same database as the shared registry, under their own paths. With no database they are lost at a restart.
- The service needs the release's library. With none, projects stay off and the log says where it looked.

### A project's owners

[Decision 0058](decisions/0058-a-project-has-owners-who-sign-in.md). Some changes need the owner of a registry, not just a writer: the tiers file (IR901), an owner's code (IR902), a behaviour's code (IR903), locks (IR905) and sending a visitor's login or a secret to a new place (IR906). A project's key is a writer and never its owner. A project's owners are GitHub accounts named on it.

```sh
curl -X PUT https://registry.example/projects/acme/owners -H "Authorization: Bearer <a maintainer's sign-in>" -d '{"owners":["alice:12345"]}'
# { "name": "acme", "owners": ["alice:12345"] }
```

- Only a maintainer of the registry (`INREGISTER_MAINTAINERS`), signed in, names a project's owners. The write key cannot, so a key holder cannot make anyone an owner. The log says who changed the list, never a key.
- An owner signs in with GitHub as on the shared registry, and must be on `INREGISTER_WRITERS` too. Point an AI tool at `/p/<name>/mcp` with no key: the `401` names `/.well-known/oauth-protected-resource/p/<name>/mcp`, and the tool signs in from there. The sign-in opens the project in place of its key.
- On their project, an owner passes IR901, IR902, IR903, IR905 and IR906. Every other rule holds, and a refused change writes nothing. The project's key is refused at those five rules, whoever holds it.
- Owning a project gives nothing anywhere else: not on the shared registry, where the owner is still a login on `INREGISTER_MAINTAINERS`, and not on another project. A maintainer of the shared registry is not a project's owner unless the project names them.
- The list is read on every request, so taking an owner off, or taking them off `INREGISTER_WRITERS`, stops them at once. It is saved with the project.
- A hosted registry with no GitHub sign-in set has no project owners, and one with no `INREGISTER_MAINTAINERS` cannot name any.

On the shared registry, `find` and `get` mark a coded block that is registered there and not in the release as `registered here, not in the release`.

## The MCP tools

The server also offers one prompt, `migrate-finding`. It is not a tool. It takes one scanner finding (`kind`, `file`, `line`, `what`, `instead`) and returns the steps to clear it. It reads and writes nothing. See [Migrating a drifted app](migrating.md).

Three tools, on purpose: every tool's description is read by the agent in every session. A caller with no sign-in sees `find` and `get`, and is told to sign in when it calls `register`.

### `find`

Search the shared list by what you need.

| Input | |
|---|---|
| `query` (string) | Words such as `download link`. Matches names, other names and purposes |

The answer starts with `This registry runs release <version>.` and then the matches, best first (up to 8), each with its settings, words, slots and events (so nobody opens a generated file to learn them), or the reason a name was left out on purpose. Behaviours, formatters, recipes and variant sets that fit are named too. So are up to five words already written whose key or text has every word of the search, to be used again by key. Brands, regions, scales, APIs and maps are listed when the search names one, or its kind (`brand`, `region`, `scale` or `step`, `api`, `map`). [API and sign-in recipes](recipes.md#api-and-sign-in-recipes) that fit, by library or by plain need, are listed apart, with their kind. They are not blocks. A coded block that is registered on this registry and is not in the release is marked `registered here, not in the release`: a site built on the release cannot draw it. It never writes.

### `get`

Read entries by name. Whatever `find` names, `get` gives. A brand comes with the settings its file writes, and a scale with its steps and what each reads. A behaviour comes with what it reads and raises, what it needs beside it, and one use taken from a composition. A formatter comes with its cases and one use. A name left out on purpose comes with what to use in its place. An API or sign-in recipe comes with its purpose, its README, its files as text with where each goes in the site, and how to use it. The registry never runs that code. Where a formatter has the name of a block, as `list` does, both are given.

| Input | |
|---|---|
| `names` (list of strings) | Entries to read, several at once. Give this or `words` |
| `words` (list of strings, optional) | Look words up instead: a whole key such as `nav.pricing`, or a start such as `nav.` or `nav.*`. Gives the default-language text and any language that lacks it. Nobody needs to open the words file |
| `at` (string, optional) | With one name: the placed block at an address from the outline, such as `0.2.1`, with everything inside it |
| `full` (boolean, optional) | For a page or composition: also give the whole card. Rarely needed |

Generated files are output, not for reading: everything an agent needs is in the answers of `find`, `get` and `register`. `register` is the one way to write (words, brand settings, scale steps, APIs, maps, blocks, pages) and names only the definition files it changed.

For a block it gives the card. For a page or composition it gives the file, the purpose, a link to the page as HTML5 when the registry has a public address, the outline (one placed block per line with its address, settings and words as written), and the words it uses with their default-language text. An entry from a released library is marked as usable but not changeable. A coded block the release does not carry is marked `registered here, not in release <version>`. For a name that does not exist it says so and offers near matches.

### `register`

Hand over a change. It is checked first. A change that would add a problem is refused and nothing is written. One that passes is written to the definition files and, with `--out`, to the generated files. All or nothing: one refused part refuses the whole change.

| Input | What it is |
|---|---|
| `recipes` | [Recipes](recipes.md) to register by name, each a name or `{ "name", "as" }`: `["dialog", { "name": "data-grid", "as": "orders-grid" }]`. The registry reads each card and the cards it is made with from its own recipes, and checks them as it checks `cards`. A card of yours with a needed name wins, and one already registered is left as it is. Refused: an unknown name (the answer gives the nearest), a taken name, and an API or sign-in recipe. Another name takes none of the recipe's other names. A second copy of a registered card under another name is refused as a duplicate (IR403). The answer lists the settings, words, slots and events of each |
| `edits` | A list of small changes inside an existing page or composition. Each has `card`, `at` (an address from the outline, or `""` for the top list) and exactly one of `replace`, `before`, `after`, `append` (with `slot` for a block with several slots) or `remove: true` |
| `cards` | Whole pages or compositions, new or replacing one of the same name. They must have `kind: "composition"`. A coded atom cannot be registered here: put its card and code in a folder of the definition and name the folder in `registerFrom` in `inregister.json`. A registry on your machine reads them at its next call, with no restart; a hosted one when it is deployed. An API or sign-in recipe is refused: its code goes in the site. A variant set is a card too, with `kind: "variants"` ([variants](variants.md)): it is written to `variants/<name>.json`, `find` lists it and `get` reads it. Only a set registered this way can be replaced |
| `removeCards` | Names of pages or compositions to remove |
| `words` | `words[language][key] = text`. A new key needs its text in every language. `null` removes a key |
| `remove` | `remove.words`: word keys to take out of every language at once. A key that does not exist, or that a page still uses, is refused. The check warns about a word nothing uses (IR214). `remove.assets`: fonts, icon sets and images to take out, by name. `remove.files`: stored files to take out, by sha256. One that is still used is refused: a font a brand draws in, an icon set a brand picks or an icon pins, an image a page shows, a file a font face or an image names. An asset from a released library and the base icon set cannot be removed. The check warns about an asset nothing uses (IR830) and a file nothing names (IR831). `remove.brands` (names) and `remove.steps` (`steps[scale]`) take out a brand or a scale step: only the maintainer may (IR907), never the default brand (IR908), and not while anything uses it, which the refusal names (IR909). A step of a released library stays ([0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)). `remove.regions` takes out regions: only the maintainer may (IR907), and never the default one (IR908) |
| `cleanUp` | The clean-up of unused files, sent alone. `"list"` answers with the stored files that nothing has named since they were uploaded (IR910) and writes nothing. Content handed in with `PUT /content/<page>` counts as naming a file; content kept only in an outside system is not seen. A list of their hashes takes exactly those out. A file that anything ever named is never on the list, because an older build of a site may still ask for its address, and nor is a file stored before the list was kept (`uploads.json`): take such a file out with `remove.files` when you know no site asks for it ([0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)) |
| `languages` | Languages to add, such as `["es"]`. Give every word in the new language in the same change |
| `regions`, `defaultRegion` | Regions to add, such as `["NZ", "AU"]`, and the one a page is written for when nobody gives it one. `null` takes the default away. Any writer may send them ([0164](decisions/0164-regions-register-through-the-door.md)). See [regions](definition-format.md#regions) |
| `content` | `content[content key][language]`, for a page whose content is kept in the definition |
| `brands` | `brands[brand]["--setting"] = value`. `null` removes a setting. The brand `shared` is the shared file. A brand the definition does not have is added when every setting the default brand sets is sent ([add a brand](brands.md#add-a-brand)) |
| `scales` | `scales[scale] = { steps, after?, before? }`: new steps for a scale that is there, such as `{ "space": { "steps": [9] } }`. Send the brand setting each step reads in every brand, or in `brands.shared`, in the same change. A floor the scale asks for is added to `brands/floors.json` with the step. A scale holds at most 64 steps, and only the maintainer takes one out, with `remove.steps` ([0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)) |
| `apis`, `maps` | APIs besides the app's own backend, and maps from an answer to a shape, by name, written to `contract/apis.json` and `contract/maps.json` ([calls to other APIs](definition-format.md)). `null` removes one, and one still used is refused. Any writer may send them, except that a visitor's login or a secret goes to a new place only on the maintainer's word (IR906, [0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)) |
| `assets` | `assets.fonts`: a list of font entries, each `{ name, kind: "font", family, fallback: "sans", "serif" or "mono", display?: "swap" or "optional", licence, faces }`. Each face is `{ file, weight, style, stretch?, unicodeRange?, subset? }` and `file` is the SHA-256 of a WOFF2 file already stored (sent in `files`, or uploaded to `PUT /assets/files`). A font the site loads itself is `{ name, kind: "font", family, fallback, licence, loaded: "site", variable? }` with no faces: a brand may then name its family with no warning, and `variable` is the CSS variable the site's loader sets, such as `--font-inter`. The name has the same rule as an icon set's and the entry becomes `assets/<name>.json`. An entry over 2 MB is refused. `assets.images`: a list of image entries, each `{ name, kind: "image", variants, alt?, decorative?, licence }`. A variant is `{ file, width, height }`, and `file` is the SHA-256 of a file already uploaded. `variants.default` is required, and a key that is a brand id is that brand's own picture. Give `alt` (a shared word key, in every language) or `decorative: true`, never neither. The check refuses a missing file (IR818), an SVG that could run code (IR820) and a missing alt (IR821). `assets.iconSets`: a list of icon sets, each `{ name, kind: "icon-set", style: "line" or "fill", viewBox, licence, icons, aliases?, flip? }`. `icons[name]` is a list of `[element, { attribute: value }]`. The name is lowercase letters, digits and hyphens, and becomes `assets/<name>.json`. A set over 2 MB is refused. The check refuses scripts and other unsafe drawing (IR801). A brand then picks the set with `--icon-set`, and a page may pin one icon as `set:name` |
| `files` | Font (WOFF2) and image (PNG, JPEG, WebP, AVIF, SVG) files, each `{ base64 }`. Each goes through the same door as `PUT /assets/files`: what it is comes from its bytes, an SVG that could run code is refused, and the size limit is the same. Each is stored under the SHA-256 of its bytes, which the answer gives, before the rest of the change is checked, so an entry in the same call may name it. A stored file stays stored when the rest of the change is refused; the check then names it (IR826) until something uses it or it is removed. Over HTTP the whole call is held to 2 MB, so a file over about 1.5 MB goes through `PUT /assets/files` instead |
| `state`, `actions`, `calls` | Contract items by name. `null` removes one. A call that sends a secret to a new place needs the maintainer (IR906) |
| `helpers` | The site's own helpers by name, such as `stock.tone`: steps made of the product's helpers, with worked cases the door runs. Never code, so any writer may send one. `null` removes one, and one a page still uses is refused. See [a helper of your own](definition-format.md#a-helper-of-your-own) |
| `formatters` | The site's own formatters by name, such as `distance`: a coded kind, its settings and worked cases, written to `formatters.json`. `null` removes one of the site's own. The product's formatter of each kind cannot be changed or taken out |
| `locks` | The owner's locks, written to `locks.json`: `locks[composition]["<handle>.<setting>"] = why it is locked`. Each composition given replaces its locks, and `null` lifts them; when none are left the file is removed. Only the maintainer may send it (IR905). Each lock is held to IR307, and every page is checked again, so a lock that a use already breaks is refused (IR308) and names the use. See [the definition format](definition-format.md#the-owner-locks-a-setting) |

Placed blocks may be written in the shorthand: `{ "text": { "tone": "muted", "text": "#docs.hello" } }`. See [the definition format](definition-format.md#the-shorthand).

Answers:

```text
Accepted. The registry is at version 2. Wrote pages/how-it-works.json, words/en.json, words/es.json, words/fr.json.
```

```text
Refused. Nothing was written.
- IR505 brands/a.css: --button-text on --button-surface: In brand "a" ... Fix: Pick a darker or lighter colour ...
```

A refusal is marked as an error in the MCP answer. A new problem is one that was not there before: problems already in the definition do not block a change that adds none. When the files your change writes still have errors from before, such as from a file changed by hand, the answer says accepted and lists them as `standing`. After a brand change this covers every brand file, `brands/floors.json` too: a step added to a scale by hand with no floor is said when you send its colours. Warnings are returned with an accepted change. Problems found before the check, such as an unknown brand or language, a card with no name, or a bad address in an edit, carry the code `IR900`.

Without a sign-in, a hosted registry answers a `register` call with `401` and a `WWW-Authenticate` header that points a tool at the sign-in. A tool with a sign-in token that is no longer valid gets `401` with `error="invalid_token"`.

## The live socket

Open a WebSocket at `/live`. Every message is JSON with a `v` field that is the protocol version, `1`.

**You send:**

```json
{ "v": 1, "type": "subscribe", "keys": ["stylesheet", "page:how-it-works-page:en"] }
{ "v": 1, "type": "unsubscribe", "keys": ["stylesheet"] }
```

**You receive:**

```json
{ "v": 1, "type": "state", "key": "stylesheet", "version": 2, "value": "/* the CSS */" }
{ "v": 1, "type": "error", "message": "..." }
{ "v": 1, "type": "error", "key": "page:nope:en", "message": "There is no state with the key \"page:nope:en\"." }
```

- On subscribing you are sent each key's current value at once, so a subscriber that reconnects is never left behind. After that you are sent a key only when its value changed, and its `version` is one higher. The version counts changes to that key for as long as the service runs.
- The keys are `stylesheet`, `brands`, `brands:index`, `brands:part:<name>`, `definition`, `plan`, `index`, `def:<piece>`, `wordpress` (the list of the WordPress files, each with its hash), `page:<name>:<language>`, the same with `:<region>` for one of the definition's regions, and `changed:<call>[:<hash>]`. A key that names nothing gets the second error and is not subscribed. That is also how a follower learns that a registry is from before `index`.
- A followed key that is taken out of the registry, a page or a piece, gets an `error` with that `key`, and is let go.
- Limits: 64 keys per connection, messages up to 64 KB. A message that is not JSON, or not an object, closes the socket with code `4002`. A subscriber with more than 4 MB waiting is closed with code `4001` and may reconnect. A message with the wrong `v` gets an `error`.
- The service pings every 30 seconds and drops a connection that does not answer.
- Locally, the handshake is refused for another host or another site's page. When hosted, it is refused for a host name not in `INREGISTER_HOSTS`.

### The backend's change signals

A backend says a call's data changed with `POST /changed` ([record 0148](decisions/0148-one-question-has-one-request-on-its-way.md)). It never sends the data.

```sh
curl -X POST https://registry.example/changed \
  -H "Authorization: Bearer $INREGISTER_BACKEND_KEY" -H "Content-Type: application/json" \
  -d '{ "changes": [ { "call": "team.list", "where": { "teamId": "t-42" }, "version": 18 } ] }'
```

| Field | What it is |
|---|---|
| `call` | A call that has `changes` in `contract/calls.json` |
| `where` | The fields in the call's `changes.by`, which pick out one entry. Leave it out when every entry of the call may have changed |
| `version` | Always needed. The version the data now has: a whole number from 0 to 9007199254740991, sent as a number and not as text. With `where`, it is the number that entry's answer gives in the field `changes.version` names. Without it, it is greater than any version an entry of the call had before |

The answer is `202` with `{"accepted": <items>}`. A message is at most 8 KB and 50 items, and 120 messages a minute are taken.

- **A version only grows.** Give each change a greater one than the last, for that entry or that call. A lower one is old news: it is taken, and not sent on. So two servers may signal in any order. Signals for one key within 250 milliseconds are sent as one, with the greatest version.
- **Never start the numbers again.** After a database is put back from a backup, or a count is set to 0, lower versions are not sent on until they pass the greatest one heard. Start the registry again then, or go on from a greater number. The registry also starts afresh for a call when its `changes` changes.
- **It forgets in the safe direction.** The greatest version is kept in memory, beside the signal count, for at most 10000 keys. A key a site follows is never let go. When one is forgotten, or the registry starts again, any version counts as new, and a page asks once more than it had to.
- **A version is not a secret, and neither is how often a call changes.** Anyone who may follow `/live` can follow a call's keys. The count tells them how many changes there were and when, for the whole call. The tag lets them check a guess at the version. To learn of one entry they must first guess its fields, and an address may try 600 keys a minute. So let `by` name fields that cannot be guessed, such as a random id, where that matters.

On `/live` the value of each key is `0` before the first signal, then:

| Key | Who hears it | Value |
|---|---|---|
| `changed:<call>:<hash>` | A page that holds that entry | `<count>:<tag>` |
| `changed:<call>` | A page that holds any entry, for a signal with no `where` | `<count>:<tag>` |
| `changed:<call>:any` | A page that holds more entries of the call than it may follow one by one, for every signal of the call | `<count>:<tag>` when only the whole call was signalled since the last send, and `<count>` when an entry was |

A page cannot follow every entry by its own key, because one client address may follow 20 `changed:` keys at once, over all its sockets. That keeps one address from filling the 1000 the service holds, and from watching many entries. The `any` key says nothing about which entry changed, for the same reason. A page that goes by it asks again each time an entry changes.

### The index and the pieces

`brands` is every brand's settings as one CSS text. It is also served in parts, so a change to one brand does not send every brand ([record 0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)). `brands:index` is `{"parts": [["head", "<hash>"], ["brand:a", "<hash>"], ...]}`, in the order of the cascade, and `brands:part:<name>` is `{"hash": "<hash>", "value": "<css>"}`. The values joined with a new line are what `brands` holds. A follower shows the sheet only when every part matches the newest index. `followBrand` and `followDefinition` do this.

`definition` is the whole definition as one value. The same definition is also served in pieces, so a site can take only what changed ([record 0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)).

| Key | Value, as JSON |
|---|---|
| `index` | `{"salt": "...", "pieces": {"block:dialog": "<hash>", ...}}` |
| `def:<piece>` | `{"hash": "<hash>", "value": ...}` |

| Piece | What `value` holds |
|---|---|
| `atoms` | `entries`, the atom cards, and `behaviours` |
| `block:<name>`, `page:<name>` | One card |
| `words:<language>` | The shared words of one language |
| `content:<key>:<language>` | The content of one key in one language |
| `library` | `manifest`, `helpers`, `formatters` and, where there are any, `variants` |
| `assets` | `icons`, `fonts` and `images` |
| `app` | `contract` and `plan` |

A hash is SHA-256 of the value written with its names sorted, cut to 16 hex characters. A follower compares hashes and never works one out. `generate` writes the hashes of what it built into `web/definition.json` as `index`, except for a site fixed at build time. A registry that says its own public address writes it before font and picture addresses, so its `assets` hash differs from a build made without it.

A piece holds what a page draws from. What a card says for people and tools, such as its `purpose`, is in the shared list and not in a piece ([0143](decisions/0143-a-page-gets-what-it-draws-from.md)).

`piecesOf` and `assemble`, in `@inregister/definition`, cut a definition into pieces and put it back.

A page served at `/pages/<name>` carries a small script that does this by itself and puts each new value in place. Sites use `followDefinition` instead: see [using it in a site](using-in-a-site.md#following-a-registry-live).

## Writing: the write key and sign-in

Anyone may read. To change anything on a hosted registry a caller shows one of:

- **The write key.** `Authorization: Bearer <INREGISTER_WRITE_KEY>`. For scripts and CI. Compared in constant time. Recorded as `write-key`.
- **A GitHub sign-in.** Each person signs in as themselves, through their own AI tool's MCP sign-in. Every accepted change records who made it, in the registry's event, in the service log, and in what the store keeps.

With neither set up, the service says `No write key and no GitHub sign-in are set, so nothing can be changed.` when it starts.

### Setting up GitHub sign-in

1. Make a GitHub OAuth app (GitHub: Settings, Developer settings, OAuth Apps, New OAuth App). Homepage URL `https://registry.example.com`, callback URL `https://registry.example.com/oauth/github/callback`. Make a client secret.
2. Give the service `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `INREGISTER_WRITERS` and `INREGISTER_HOSTS` (sign-in needs a host name to know its own address).
3. In the AI tool, add the server and sign in. In Claude Code: `claude mcp add --transport http inregisterai https://registry.example.com/mcp`, then `/mcp` and choose to sign in.

How it goes: the tool registers itself at `/register` and sends the browser to `/authorize`, which shows a page naming the tool and where the sign-in will go. After you approve, GitHub signs you in, GitHub sends the browser back to `/oauth/github/callback`, the registry checks your login against `INREGISTER_WRITERS`, and the tool swaps its code at `/token` for an access token. The consent page is there because without it anyone could register a tool of their own and send a listed writer a link that hands the attacker a code.

- Access tokens last 1 hour. Refresh tokens last 30 days and each works once.
- Only the SHA-256 of a token is kept.
- A login is tied to the GitHub account number it was first seen with, so a renamed and reclaimed login cannot sign in.
- Metadata is at `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server`.
- Redirect addresses a tool may register: `https`, `http` on this machine, or the tool's own scheme. Not `javascript:`, `data:`, `file:` or the like, and no fragment.

### Rate limits

| What | Limit |
|---|---|
| Sign-in routes (`/register`, `/token`, `/authorize`, `/authorize/decision`, `/oauth/github/callback`) | 40 a minute per address. Over it: `429 slow_down` with `retry-after: 60` |
| `/try/brand` | 30 a minute per address. Over it: `429` |
| Sign-ins waiting at once | 20 per tool, 2000 in all. Registered tools: 1000. Over it: `temporarily_unavailable` |
| Bodies | MCP and content 2 MB, sign-in 16 KB, `/try/brand` 2 KB |
| One change | At most 2,000 cards, edits and removals together, and 8 MB, refused before the check reads it. Through MCP the 2 MB of a body comes first. Send a larger one in parts, the cards others are made of first |
| Problems | A change that brings more than 10,000 is refused in one sentence. Send a few of its cards to see what the check says of them |

On a hosted service the address of a caller is the last entry of `X-Forwarded-For`, the one the proxy added. There is no limit on reading pages.

## What fails the check is not sent

[Decision 0126](decisions/0126-nothing-is-sent-that-fails-the-check.md). The registry never sends out what fails the check. It keeps serving the last good version and says why. "Fails" means it adds an error that was not there before, as with `register`.

| Way in | What happens |
|---|---|
| `register` (MCP) | Refused, with each problem and its fix |
| `PUT /content/<page>` | Checked as the same content in every language, also for a page whose content is handed in. `422` with each problem and its fix. A page that takes no content takes none |
| A file changed outside the service, on a hosted registry | Taken only when it passes. Otherwise the last good version stays, the version does not move, the problems are logged, and `/health` says so in `held`. A change through the door that would bring the broken file in is refused too |
| Saved files laid back at start | A saved change that fails is held back and the repository's own file is served. The copy stays in the store, the log names it, and `/health` says so in `held` |

**On your own machine** (no `--public`) every file edit is taken at once, broken or not, and its problems are shown. That is how a definition is written. There is nothing to set.

## Storage

What a hosted registry accepts has to be kept somewhere, because a host may wipe its disk when the service restarts.

The service keeps files through a **store**. A store is a small interface in `packages/service/src/store.ts`. [`packages/service/STORES.md`](../packages/service/STORES.md) is the full guide to stores: what is kept, every address form (Windows ones included), and how to write and test a store module of your own. Anything that implements it can hold the registry's changes:

```ts
interface Store {
  load(): Promise<StoredFile[]>;                       // every file kept
  save(files: readonly StoredFile[]): Promise<void>;   // keep these, each replacing an earlier copy with the same path
  drop(paths: readonly string[]): Promise<void>;       // forget these paths
  close(): Promise<void>;
}
```

A second interface, `AuthStore`, keeps sign-ins (tokens, registered tools, login bindings) the same way. The store holds a copy of each file an accepted change wrote or removed. When the service starts, those copies are laid back over the definition files it was started with, and then the registry reads them as usual. A copy remembers what the repository's file looked like when it was first changed. If the repository's own file has changed since, the repository's wins and the copy is dropped.

The built-in stores, chosen by the scheme of `DATABASE_URL`:

| Address | Store | Notes |
|---|---|---|
| (nothing set) | Memory | Lasts as long as the process. The service warns loudly at start that nothing is saved. `/health` says `saved: false` |
| `postgres://...` or `postgresql://...` | PostgreSQL | Tables are made at start when missing: `definition_files`, `auth_tokens`, `auth_clients`, `auth_logins`, and `gateway_sealed` when a token key is set. No migration tool |
| `mongodb://...` or `mongodb+srv://...` | MongoDB | The database is the one named in the string. Collections of the same names. `MONGODB_URI` also still works |
| `sqlite:<path>` | SQLite | One file, no server and no new dependency. It uses the SQLite that comes with the runtime (`node:sqlite` on Node 22.5 and later, `bun:sqlite` on Bun). Same tables as PostgreSQL |
| `file:<folder>` | JSON files | No database at all: `<folder>/definition/` has one JSON file per stored file, `<folder>/auth/` has the sign-in records, `<folder>/gateway/` the sealed tokens. Each write goes to a temporary file and is renamed over the real one. One registry process should own a folder |

`sqlite:` and `file:` addresses take a path written any of these ways, and they work the same on Windows: `sqlite:data/registry.db`, `sqlite:/var/lib/registry.db`, `sqlite:C:/data/registry.db`, `sqlite:///C:/data/registry.db`, `file:data/store`, `file:///C:/data/store`. A relative path is read from the folder the service runs in. A bare drive letter such as `C:\data` is refused with a message that says to write `sqlite:C:\data` or `file:C:\data`.

### Any other database

The list above is not a fixed one. A store is two small interfaces, so any database can hold the registry's changes. Write a module that exports two functions, and name it in `INREGISTER_STORE_MODULE`:

```ts
import type { AuthStore, Store } from '@inregister/service';

export async function openStore(url: string): Promise<Store> { /* open the database, return the four methods */ }
export async function openAuthStore(url: string): Promise<AuthStore> { /* the same, for sign-ins */ }
```

`url` is the value of `DATABASE_URL`, which may use any scheme when a module is set. The module is a path (`./my-store.mjs`, read from the folder the service runs in), a `file:` address, or a package name. It is loaded at start, so a module that is missing or lacks either function stops the service early with a message that says so. The code for the built-in stores in `packages/service/src` (`postgres-store.ts`, `sqlite-store.ts`, `file-store.ts`, and the MongoDB ones in `store.ts`) are worked examples, and `packages/service/test/` holds the behaviour every store is held to. To add a store to the product itself, return it from `openDatabase` in `packages/service/src/stores.ts` and teach `kindOfAddress` its scheme.

A module may also export `openSealedStore(url)`, for [the gateway's tokens](#the-gateways-tokens). Without it they are held in memory only, and the log says so.

### The gateway's tokens

A site's token, set at `PUT /gateway/tokens`, is held in memory. With `INREGISTER_TOKEN_KEY` set it is kept in the same database too, so a registry that starts again still has it ([0136](decisions/0136-the-registry-gateway-could-keep-tokens-sealed.md)).

- Each registry, and each project, has one record: its tokens, its settings and what each is for. It is sealed with AES-256-GCM. The database sees only the sealed text, in `gateway_sealed` (a table, a collection, or the folder `gateway/`).
- Keep the key apart from the database and its copies. Whoever has both can read the tokens. Whoever has only one cannot.
- A token is read back only when the call and the API it was set for are unchanged. If they changed while the registry was down, it is dropped, and must be set again.
- **Changing the key** means setting the tokens again. A record sealed with another key is not read: the log says so once, and it is left in place until tokens are set again or taken away.
- An old copy of the database holds the tokens it had then. When a token leaks, end it where it was made, not only here.

### Mistakes it catches at start

- `INREGISTER_TOKEN_KEY is not 32 bytes in base64.` The message never repeats what was given.

- `Both DATABASE_URL and MONGODB_URI are set. Set only one: the registry keeps its changes in one database.`
- A `DATABASE_URL` that starts with a drive letter, not a scheme, is refused and the message says what to write instead.
- A `DATABASE_URL` with no known scheme is refused, listing the schemes. The password in the address is hidden in the message.
- `INREGISTER_STORE_MODULE could not load "<name>": ...`, or `... must export both openStore(url) and openAuthStore(url).`

A save that fails is said in the log and does not stop the service. The change is still in the running registry and is lost only if the machine restarts before a later save succeeds.

Storage applies only with `--public`. A local registry writes straight to its definition folder and has nothing to restore.

## The build hook

`INREGISTER_BUILD_HOOK` is a web address, such as a Vercel deploy hook. After accepted changes, the service calls it with `POST`. Changes that land close together start one build: the hook is called once things have been quiet for 15 seconds. A call that fails is logged, with the address never written to the log, and the next accepted change tries again. On shutdown a waiting build is asked for at once.

This matters because a site that follows its registry still loads only the blocks it was built with. A new build brings any new blocks.

## What it logs

Lines go to standard error. Start-up says how many entries it has and how many problems to fix, the address it answers on, whether anyone can change anything, whether a build hook is set, and whether changes are saved. A change signal is logged with how many calls and items it had, and how many were old news, never the fields or the versions. Accepted MCP changes are logged with who made them and the files written. Fatal start-up mistakes are in [troubleshooting](troubleshooting.md#the-registrys-start-up-messages).

On a hosted service, an unhandled error is logged and the service carries on.
