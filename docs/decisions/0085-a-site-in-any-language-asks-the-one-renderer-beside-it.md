# 0085. A site in any language asks the one renderer, run beside it

**Status:** Accepted, 2026-12-23, with the merge of #371. Issue #342. Adds to [0016](0016-html-first-and-agnostic.md). Keeps [0004](0004-one-state-registry-register-and-listen.md), [0006](0006-first-paint-from-a-snapshot.md) and [0060](0060-the-signed-in-visitor-and-the-gateway.md)
**Box:** Components: page registry and subscription; State: WebSocket

## Context

`renderPageToHtml` runs only in JavaScript. A site on PHP, .NET or Ruby can follow the registry in the browser, but its first HTML is empty, or is written by hand in the server's own templates. Hand-written HTML is the drift this product exists to stop: an AI tool with a template to fill has a reason to write its own page.

So the answer has to keep the diagram in [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) true for a page drawn on any server. The page comes from the page registry, through the one door, and a change reaches it live.

## The ways weighed

| | A renderer in each language | The registry answers with the HTML | The site's gateway answers | HTML at build time, with places for data | **The release's renderer, beside the site** |
|---|---|---|---|---|---|
| Follows the one service | Each would need its own follower | It is the service | Yes, if it followed | No, it is a copy | Yes, the `definition` key |
| A change shows without a new build | Only if its follower and its renderer both know it | Yes | Yes | No | Yes, on the next page |
| No second renderer to drift | No: one more for each language, for every atom, behaviour, helper and formatter | One | One | One, but filling the places is a second: lists, conditions and formats need the renderer | One |
| What it asks of the owner | A package, and waiting for it to catch up | Nothing to run | A JavaScript server, open to browsers | A build step for each change | One more local program, and Node |
| Private data that leaves the site | None | **All of it, to a shared or public service** | None | None | None |
| Caching | The site's own | The registry would hold visitors' pages, or hold none | The site's own | The files | The site's own; the renderer keeps nothing |
| When it is down | Nothing to be down | Every site's first HTML is gone at once | Sign-in and calls go with it | Nothing to be down | The browser draws the page, as it does today |

- **A renderer in each language** is how a helper is proved, by shared cases. A helper is a few lines. A page is every atom's markup, and it has to match to the element for the browser to adopt it. It would always be behind the first.
- **The registry** is the closest to the diagram, and it fails on one thing that cannot be given up: a visitor's data must never be sent to it. It already serves each page's HTML at `/pages/<name>`, drawn with sample answers. That stays.
- **The gateway** answers browsers. An address that takes any data and gives HTML does not belong on a public door.
- **At build time** a change waits for a build, which is what this product takes away.

## Decision

- **One renderer, run beside the site.** The release's tool gets `inregister draw`. It answers `POST /draw` with exactly what `renderPageToHtml` gives, to a server in any language.
- **It follows the registry.** It starts from the built definition, subscribes to `definition` on `/live`, and draws the next page from each accepted change. A definition that cannot be drawn is not taken, and the last good one stays. That is proved, not assumed: the pages lately drawn are first drawn from the new one in a process of its own, with no visitor's data.
- **A request names a page. It never brings one.** There is no field for a definition or for markup. What is not registered cannot be drawn, so the door and the check stay the only way in.
- **The browser takes over with the same definition,** the registry's, and keeps every atom's own element. The atoms that do not adopt their inside yet (issue 184) draw that once more as they wake, as over any server's page. This record changes nothing there.
- **It is closed, because it takes a visitor's data.** What someone could try, each refused and each held by a test:

  | They try | What happens |
  |---|---|
  | To reach it from another machine | It listens on the loopback address only, with no option for another |
  | To ask without the key | 401, the same for every address. It does not start with no key or one under 32 characters |
  | To ask from a web page in the owner's browser, or by a name that points at this machine | 403 for any `Origin` or `Sec-Fetch-Site`, and for any other `Host` |
  | To draw a page or a definition of their own | 400 or 404, never saying back what was sent |
  | To put markup in a visitor's text | It stays text |
  | To read one visitor's page through another's | Each page is drawn from its own request, and nothing is kept |
  | To find data in a cache or a log | `no-store` on every answer. The log has a page's name, a status and a time. What a drawing prints, or says when it fails, is dropped |
  | To stop it with a definition or data that nests without end | Data gets 400, and the definition is not taken. The door refuses such a change too (IR182), and the check, `generate` and `format` say so of a file |
  | To forge a line in its log | Characters that start a line or move the cursor are taken out, here and in the registry's own log |
  | To have it send data out | It connects only to the registry it follows, over TLS, and sends one key name |
  | To wear it out | Limits on the body, its time, the HTML, the drawing time, the memory and the pages waiting. A page that never ends has its process ended, and the next page gets a new one |

- **Its being down costs speed, not the page.** The client gives up in 2 seconds and the browser draws.

## Consequences

- What is handed in as data reaches the browser as JSON, shown or not, since the browser needs it to take the page over. So a site sends only what the page shows, and the guide says so first.
- An AI tool on a PHP site has the same three tools and no page template to write. Nothing is added to a card, so there is nothing new to get wrong.
- The site's machine needs Node 20. A single file that needs no Node could be built later from the same code.
- The owner sees less when a drawing fails, on purpose. The same page in a browser names the problem.
- For the moment a change is on its way, the server and the browser may hold two definitions. The page is then drawn once in the browser.
- One page is drawn at a time. A site that outgrows it needs more drawing processes, which can be added behind the same address.
- A site's own coded atoms are not drawn, as in `web/server.js` today.
- A server that keeps a page with no visitor data in its own cache decides for how long, and a change waits that long there.
