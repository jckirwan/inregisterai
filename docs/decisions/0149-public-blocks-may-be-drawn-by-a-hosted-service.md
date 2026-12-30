# 0149. Public blocks may be drawn by a hosted service, apart from the registry

**Status:** Accepted, 2026-12-30. Issues #480, #481, #482 and #483. Adds to [0085](0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md), and keeps its rule that a visitor's data never leaves the site. Keeps [0004](0004-one-state-registry-register-and-listen.md), [0060](0060-the-signed-in-visitor-and-the-gateway.md) and [0126](0126-nothing-is-sent-that-fails-the-check.md). Uses the place of [0106](0106-a-page-keeps-a-place-for-the-sites-own-content.md), the one-time code of [0123](0123-a-site-gets-its-live-code-from-its-own-gateway.md), the index of [0124](0124-a-site-follows-an-index-and-fetches-what-changed.md) and the takeover of [0147](0147-a-served-page-wakes-a-few-atoms-at-a-time.md).
**Waits for:** the maintainer to accept drawing public content away from the site's own machine, and to say who may use a service and who runs and pays for one. Until then the service does nothing unless it is started with `--hosted`.
**Box:** State: the registry service and the state registry's index. Components: block registry, the page drawer

## Context

0085 gives a site in any language its HTML from the one renderer, run beside the site. That needs Node on the site's machine. A lot of ordinary hosting has PHP, a database and nothing else, and a content system on it has no way to send a drawn block.

0085 turned down every other place to draw for one reason: a visitor's data must not leave the site. A published post has none. Anyone can read it at its own address already. So it is a different case, and this record is about that case alone.

A post is not a page of the definition either. It is the site's own prose with a few blocks in it, so what is drawn is one composition at a time.

## The ways weighed

| | The registry draws | One service for every project | **One service for each project, beside the registry** | A renderer in PHP | The editor's browser draws and sends the HTML | Nobody: the visitor's browser draws |
|---|---|---|---|---|---|---|
| Asks of the site's machine | Nothing | Nothing | Nothing | A package that must keep up | Nothing | Nothing |
| One renderer | Yes | Yes | Yes | No: 0085 weighs why not | Yes | Yes |
| What it is trusted with | Site content comes into the process that holds the door, the keys and the sockets | Every project's content and definition in one process | One project's public content | Nothing leaves | HTML from a browser is put before every reader | Nothing leaves |
| When it is flooded | Live updates and the door slow down for every site | Every project slows down | That project's drawing slows down | The site's own | The site's own | Nothing to flood |
| A key that leaks | The project's key also changes the design | A list of keys in one place | Draws public blocks of one project | None | None | None |
| First HTML | Yes | Yes | Yes | Yes | Yes | **No** |
| Cost to run | None more | One program | One small program for each project | The most work, forever | None | None |

- **The registry** runs as one replica, because its sockets live in it. A drawing that is slow or ends its process should cost the drawing, never the door. And content that is not the design has no reason to be there.
- **One service for every project** is cheaper to run. It has to hold every project's key and definition, and one mistake shows one project another's words. It can be built later behind the same request, if the cost of one each turns out to matter.
- **HTML from the editor's browser** asks the site to trust markup from whoever may write a post. Many content systems allow that to almost no one, and this would go round it.
- **The visitor's browser alone** is what happens when the service is down, and it is good enough for that. A page with no words in its first HTML is not good enough as the normal way.

## Decision

### 1. A program of its own, for one project

`inregister draw` gets a second way to run, `--hosted <host name>`. It is the same program and the same renderer as 0085. It follows one registry, or one project on one, and holds one definition and one key. Two projects are two programs, so there is no code that has to keep them apart.

Without `--hosted` nothing changes: 0085's service listens on its own machine only, and refuses to listen anywhere else.

### 2. What is public, and how that is held

**Public content is what a reader with no session can read now, at an address anyone may open.** These are not public: a draft, a scheduled post, a preview, a private post, one behind a password or a membership, and anything that is worked out for one visitor, such as a name, a basket or a price of their own.

No service can tell a draft from a post by its words. So it is held in three places, and the first two are not trust:

| Where | What holds it |
|---|---|
| The shape of a request | It takes a composition's name, settings, words and slots. There is no field for a page, a call's answer, state, a visitor or an address. A page that shows a visitor's data cannot be asked for at all |
| The request itself | It must say `"public": true`, so a client says it for each ask and one that forgot is refused. A request with a cookie is refused, since a cookie means a visitor's request was passed on |
| The site | It sends a post only when it is published, has no password and is open to all, and it asks when the post is saved, never while a visitor waits. A draft or a preview is drawn in the writer's own browser. Personal parts are drawn in the visitor's browser |

The third is the site's promise. The service cannot check it, so nothing is built on it: what is sent is treated as if it were private, and is not kept, logged or said back.

### 3. A request names what is registered, and brings only values

- It names a composition the definition has. An atom, a page and a name that is not there get the same answer.
- Settings and words are values. They are held to the card's shapes before anything is drawn, and a name the card does not have is refused. A value that is written like a bind, a word or an action is only text or a group that does not fit.
- A slot takes more compositions, by the same rules, or a **place** by name. A place is the empty element of 0106. The site puts its own content in it after the answer comes, such as a paragraph of the post. So the site's markup never goes to the service, and the service has no field that takes any.
- There is no field for a definition, a stylesheet's text or a script.

### 4. Many blocks in one post

- Each block has an **id** the site gives it, once on the page. Every id the runtime makes for that block, its ARIA links and its layout rules start from it. So the same composition twice in one post, drawn in two requests on two days, shares nothing.
- `drawBlock` takes a block over in the browser as `drawPage` does a page, with the same element kept for every atom. A post's blocks share one contract layer (0148) and the document's one overlay stack.
- One block waking wakes the same atoms in all of them, since a browser defines a name once. So what a reader typed in any block is kept before the first one wakes.
- A batch call draws many blocks. One that cannot be drawn says so in its own place, and the rest are drawn.

### 5. Sign-in, and what is refused

The service has a key of its own, at least 32 characters, that can do one thing: draw. **The project's key is never given to a site for this.** That key changes the design, and a content system's database is a poor place for it.

| They try | What happens |
|---|---|
| To ask with no key, or a wrong one | 401, the same for every address, before the body is read |
| To ask from a web page | 403 for any `Origin` or `Sec-Fetch-Site`. No answer has a CORS header |
| To ask by another name, or over plain HTTP | 403 for a `Host` that is not the one it was started with, and for an ask the host's proxy did not get over TLS |
| To pass a visitor's request on | 400 for a cookie |
| To draw a page, or hand in data, state or a definition | 404 or 400. The fields are not there |
| To put markup or a script in a word | It stays text. An address that is not a safe one is not drawn, as a link, a picture, a video or a recording, by the atom's own rule |
| To make it fetch something | Nothing in a request is fetched. It connects only to the registry it follows |
| To wear it out | Limits on the body, how long it may take, the blocks in an ask, a text, a list and all the values in a block, the time of each block and of the ask, the HTML, the memory, the asks that wait, the connections, and both the blocks drawn in a minute and the time spent on them. The HTML is measured in the process that drew it, before it is sent on. A block that never ends has its process ended, and the next gets a new one |
| To put a broken design in its place | The compositions drawn lately must draw from a new definition before it is used. This finds what fails with no values. One that fails only with a post's own values is found when it is asked for |
| To learn from what it says | `GET /pieces` names only what a block can be drawn from, and no page or content. A refusal names a setting of the card at most, never a value. The log has a count, a status and a time |
| To find content later | Nothing is written. Every answer says `no-store` |

`GET /health` answers without a key, for the host's own check, and says only that it runs.

**A site that saves an answer checks it first.** This holds for any site, in any language. It refuses an answer with a `script` element, with an attribute whose name starts with `on`, or with an address on another site where the block it sent gave none. It keeps the HTML it had. The renderer writes neither of the first two, so this costs a good answer nothing, and it is what stands between a service that was taken over and every reader.

### 6. When it is down

The site keeps the HTML it saved, and a post saved meanwhile goes out with empty elements that the browser draws, until an ask works. So an outage costs a new post its first HTML and nothing else. A site never waits for the service while a visitor does.

### 7. Knowing what to draw again

A brand change is CSS and touches no saved HTML. A change to a composition, an atom, a shared word, an asset or a formatter may.

- A composition is drawn from these pieces of 0124's index: `atoms`, `library`, `assets`, `words:<language>` with the languages it falls back to, and `block:<name>` for it and every composition it reaches. `app` and `content:` are not among them, since a composition reads neither. One function lists them, `piecesOfBlock`.
- The answer to a batch gives those pieces with their hashes for each block, and the release that drew. The site keeps them beside the HTML.
- On a schedule the site asks the service for every hash as it is now, and draws again what has one that differs, or everything when the release does. It compares text and hashes nothing itself. The hashes are the ones in the registry's `index`. The service gives them because a project's index needs the project's key, which a site must not hold.
- `words:<language>`, `atoms`, `library` and `assets` are shared, so a change to one marks every block that uses it. A block drawn again to the same HTML is not saved again, so no page cache is cleared for it. Cutting those pieces finer would make the index longer for every site that follows it. It can be done later if posts are drawn again too often.

### 8. Running your own

It is the same command. A person who hosts a registry starts it beside that, or on any machine with Node 20, behind something that ends TLS:

```sh
INREGISTER_DRAW_KEY=... INREGISTER_PROJECT_KEY=... \
  inregister draw web/definition.json --port 4180 --follow https://registry.example.com/p/shop --hosted draw.example.com --listen 0.0.0.0
```

`deploy/draw` has an image that holds this program and nothing else, with files for Render, for Fly.io and for any machine with Docker. Each makes the draw key itself or has the host make it, and asks only where the design comes from. Before it starts, `--check` looks at the settings, and a service with a weak key, the project's key or no host name does not start.

A project on a hosted registry has no key that can only read (0058 left it for later). So following one from here puts a key on this machine that can change the design. A definition file in place of the registry avoids that.

Without `--listen` it answers on `127.0.0.1` alone, for a proxy on the same machine. A site whose own machine has Node needs none of this: 0085's service takes the same request.

## What is still a risk

- **A site can send what is not public.** A bug or a bad setting in the site's code is enough. The service then sees it for the time of one drawing.
- **Whoever runs the service can read what it is sent**, by changing the program or reading its memory. This is why the content is public content only.
- **Whoever takes over the service, or the way to it, writes HTML into every site that saves its answers.** This is the largest one. TLS, a key for each project and one program for each project make it smaller, and nothing here makes it nothing. A site that checks each answer, as it must, stops what would run. It does not stop words that lie.
- **The registry has the same reach.** Whoever may change a composition changes what is drawn, as on every site that follows it. That is 0005's door and the project's key.
- **An address in a setting is the writer's.** An `https` link or a picture from a listed host may still lead somewhere bad. The atoms refuse other kinds, and the site decides who may write posts.
- **A key that leaks** lets someone draw public blocks of one project until its limit, and slow that project's own asks. A new key needs a restart, and both sides told.
- **The definition can be read through it.** Whoever has the key sees the shared words and shapes a drawing shows. They are on the public site already.
- **Someone with no key can fill its connections**, and keep the site out until they end. It holds 100. Only the proxy in front can limit one address, so the guide asks for that.
- **The host's own logs** hold an address, a time and a size for each ask. That says when a site publishes.
- **Memory is not wiped.** What was drawn last may stay in the program's memory until it is used again, and a crash dump written by the host would hold it. A host should write none.
- **A picture's or a link's address may be personal**, such as one with a token in it. It is public once the post is, but a site should not put one there.

## Consequences

- One more small program for each project that wants it, and someone pays for it. Who, and for whom, is not decided here.
- A site keeps drawn HTML in its own database, which a release may make old. The release that drew is kept beside it, and a new one is a reason to draw again.
- A composition that waits for its page to answer an event, such as one the page opens, does little in a post. It is drawn, and what no one hears does nothing.
- The first styles and the early press of 0144 work on a post as on a page, since each block's root carries the same marks.
- 0085 stays as it is. A page with a visitor's data is drawn beside the site, or in the browser, and nowhere else.
