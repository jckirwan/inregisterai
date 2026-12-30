# Self-hosting

You can run the registry on your own machine or server with open-source parts only. This page helps you choose how, and covers the things that matter after it is up: the database, backups, upgrades and why you run one copy. The step by step for Docker Compose is in [deploy/README.md](../deploy/README.md). It is not repeated here.

For what the service does and every setting it reads, see [the registry service](registry.md).

On Windows? See [Windows](windows.md): Docker Desktop, running the registry as a Windows service, and putting IIS or Caddy in front of it. For .NET apps that follow a registry, see [.NET and SignalR](dotnet-and-signalr.md).

## Choose a way to run it

| Way | Good for | How |
|---|---|---|
| Docker Compose | A server of your own. Brings PostgreSQL and HTTPS with it | [deploy/README.md](../deploy/README.md) |
| Render | A quick hosted service | `render.yaml`, below |
| Any host with Node 20 or later | Anything else | `node dist/release/cli.mjs serve definition --public`, after `bun run release` |
| Your own machine, no `--public` | Trying it, and AI tools that start it as a child process | [getting started](getting-started.md) |

All of them run the same service. Whichever you pick, set up a database, who may write, and the host name.

## Docker Compose

`deploy/` holds a Compose file for three containers: the registry, PostgreSQL 17 and Caddy (which gets a real HTTPS certificate by itself when `DOMAIN` points at the server). Only Caddy is reachable from outside. The short version, from `deploy/`:

```sh
cp .env.example .env     # fill in POSTGRES_PASSWORD at least
docker compose up -d
curl -k https://localhost/health
```

The registry image is built from source by `deploy/Dockerfile`: `bun run release`, then plain Node 22 as a user that is not root. The definition is copied into the image and must be writable, because an accepted change is written into it (and saved to the database, so it survives a restart).

Set `DOMAIN` for a real name. Fill in `INREGISTER_WRITE_KEY` or the three GitHub settings so someone can change the registry. With neither, anyone may read and nobody can write. Every setting is explained in `deploy/.env.example`, and the README there covers pointing a site at it and connecting an AI tool.

## Render

`render.yaml` is a blueprint for Render. It builds with `bun run release` and starts `node dist/release/cli.mjs serve definition --public`, with `/health` as the health check. Render sets the port and `RENDER_EXTERNAL_HOSTNAME`, which the service reads, so its own address is answered with no `INREGISTER_HOSTS`.

Set it up in this order:

1. **A database.** The blueprint's plan wipes its disk each time the service wakes from sleep, so a hosted registry needs a database from the start. Give the service a database address as `DATABASE_URL`. That plan has no disk that lasts, so use a hosted PostgreSQL or MongoDB address, not `sqlite:` or `file:`. See the next section.
2. **The blueprint.** Deploy it. It asks for the secret settings, and makes up `INREGISTER_WRITE_KEY`, which you read under the service's Environment tab.
3. **Who may write.** Make a GitHub OAuth app with the callback URL `https://<your host>/oauth/github/callback`, and give `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `INREGISTER_WRITERS`.
4. **The site's build hook**, if you want the site to build again after each change: `INREGISTER_BUILD_HOOK`.

`/health` answers `"saved": true` when changes are being saved. The blueprint file names `MONGODB_URI` as the database setting in its comments. It does not list `DATABASE_URL`, so add that variable yourself in the dashboard if you use PostgreSQL.

## The drawing service for a site with no Node

It is a program of its own, apart from the registry, in `deploy/draw`. See [drawing public blocks on another machine](hosted-drawing.md#set-one-up).

## The colour trial

`/try/brand` lets a visitor try a brand colour, with no key. It is off by default and answers `404`. To turn it on, set `INREGISTER_TRIAL_BRAND` and `INREGISTER_TRIAL_SETTINGS`, such as `a` and `--palette-blue`, and restart. Only the visitor who asked sees the colour, and nothing is kept. See [the trial](registry.md#the-trial-of-a-brand-colour).

## Editing files on a hosted registry

A registry started with `--public` takes a file changed by hand only when it passes the check, and lays saved changes back at start only when they pass. Otherwise it goes on serving the last good version, logs the problems, and `/health` says so in `held`. There is nothing to set. See [what fails the check](registry.md#what-fails-the-check-is-not-sent).

## Choose a database

The registry keeps accepted changes, and sign-ins, through a store. Pick the one your host can give you:

| Choice | Set | When |
|---|---|---|
| PostgreSQL | `DATABASE_URL=postgres://...` | The default for Docker Compose. Tables are made at start |
| MongoDB | `DATABASE_URL=mongodb+srv://...` (or `MONGODB_URI`) | Fine where you already run it. The address has the database name in it |
| SQLite | `DATABASE_URL=sqlite:/var/lib/registry/registry.db` | One small registry on one machine. No database server to run. Keep the file on a disk that survives restarts |
| JSON files | `DATABASE_URL=file:/var/lib/registry/store` | The simplest thing that is saved. You can read every file. One registry process should own the folder |
| Your own | `INREGISTER_STORE_MODULE=./my-store.mjs` | Any other database: see [any other database](registry.md#any-other-database) |
| None | nothing | Local trials only. The service says so loudly and loses every change at its next restart |

The address picks the store by its scheme. Set `DATABASE_URL`, or the older `MONGODB_URI`, never both. The stores are a small interface, so more can be added: see [storage](registry.md#storage).

A database holds a copy of each file an accepted change wrote, plus sign-ins. It is small. It is not the source of truth for the definition: the definition files that were in the image are, and a stored copy is laid over them at start. If you ship a new definition in a new image and change a file the registry had also changed, your file wins and the stored copy is dropped. This is logged at start: `store: dropped N saved file(s) because the repository's own copy has changed`.

## Back up

With Docker Compose, everything the registry keeps is in the `pgdata` volume. A dump is the easiest copy:

```sh
docker compose exec -T postgres pg_dump -U inregister inregister > inregister-backup.sql
docker compose exec -T postgres psql -U inregister inregister < inregister-backup.sql   # restore, into an empty database
```

`docker compose down` keeps the volume. `docker compose down -v` deletes it, and the registered changes with it.

For SQLite, copy the file while the registry is stopped, or use SQLite's own backup command. For JSON files, copy the folder. For another database, use its own backup tool. The registry's changes are in `definition_files`; sign-ins are in `auth_tokens`, `auth_clients` and `auth_logins`. Losing sign-ins only asks people to sign in again.

Also keep your definition in git. The files are the source of truth, and a registry's changes can be copied back to the repository from the running service (the files in its `definition` folder).

## Upgrade

1. Pull the new version, and read what changed.
2. Rebuild: `docker compose build registry` then `docker compose up -d` (or deploy again on your host). The release number is in `/health` as `release`. What each release changed is in the [changelog](../CHANGELOG.md).
3. Check `/health`. Check the start-up lines in the log.

The database tables are made when the service starts if they are not there, and there is no migration tool. Take a backup first.

A site built on an older release keeps working against a newer registry for what it already has. A change that needs a block the site was not built with needs a new build of the site.

## Watch a deployed site

`bun run live-site --url <address>` opens every page of a deployed site in a headless browser for about 30 seconds (`--seconds` to change it), walks between them, and fails on a page error, a console error, a response of 400 or more, or a page that goes blank after it was drawn. The deploy workflow runs it after each deploy.

A host's bot protection may challenge a headless browser from a cloud runner in place of serving the page. If the host gives a secret for automation, such as Vercel's "Protection Bypass for Automation", set it as `VERCEL_AUTOMATION_BYPASS_SECRET` and the watch sends it to the site's own address only. Some challenges cannot be skipped that way: on Vercel, platform mitigation asks for `/.well-known/vercel/security/request-challenge` and answers 403 with the header `x-vercel-mitigated: challenge`. Such a page is not failed. The watch prints `warning: ... the host challenged the watcher, not checked` and skips the page, together with the 403 and the console's "Failed to load resource" error that follow from it. Everything else on that page still fails. When every page was challenged, nothing about the site was checked, so the watch fails. With `--registry <address>`, the registry the site follows, it builds this commit's site on the machine it runs on instead, and watches that follow the live registry. It then says that the host itself was not seen.

## List it in the official MCP registry

`server.json` at the top of the repository is the listing for the [official MCP registry](https://registry.modelcontextprotocol.io). It describes the hosted registry as one remote server over streamable HTTP, at `https://inregisterai.onrender.com/mcp`. A test (`packages/service/test/server-json.test.ts`) checks it against the registry's own schema, a copy of which is kept in `packages/service/test/server.schema.json` so the test needs no network. Reading is open, so a listed client can connect and use `find` and `get` at once. `register` needs a sign-in or a write key.

If you host your own registry, copy `server.json`, change `name` to a namespace you can prove (`io.github.<your login>/<name>`, or a domain you own as `com.example/<name>`), and change the `url` in `remotes` to your own `/mcp` address. Raise `version` when the listing changes. The registry accepts a version only once.

Publishing is automatic. When `server.json` changes on `main`, the `MCP registry` workflow (`.github/workflows/mcp-registry.yml`) installs a fixed version of `mcp-publisher`, checks it against the sha256 written in the workflow, signs in with GitHub's own short-lived token for that run, and publishes. No secret is stored. The maintainer can also run it by hand from the Actions tab, on `main` only. Then check the listing: `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=inregister"`.

To publish your own copy by hand, install `mcp-publisher` from the [registry's releases](https://github.com/modelcontextprotocol/registry/releases) or with `brew install mcp-publisher`, then:

```sh
mcp-publisher login github     # prints a code to enter at github.com/login/device
mcp-publisher publish          # reads server.json in the current directory
```

## One replica only

Run one copy of the registry. The people and sites watching for changes over the WebSocket are held inside the registry process. A second copy would not tell them about changes made on the first. The database could be shared, but a change made on one copy would only reach the other after a restart. Keep one replica, and let Docker (or your host) restart it if it stops. The service is also the only writer to its definition files.

## Safety

- Serve it over HTTPS only. The Caddy proxy in `deploy/` does this for you.
- Keep `GITHUB_CLIENT_SECRET`, `INREGISTER_WRITE_KEY`, `INREGISTER_TOKEN_KEY`, `INREGISTER_BUILD_HOOK` and the database password out of the repository. Keep the token key apart from copies of the database too.
- Give `INREGISTER_WRITERS` only the people who may change the design system. Reading is open to anyone.
- Put `INREGISTER_HOSTS` to the names you serve. A request for any other name gets `403`.

See [SECURITY.md](../SECURITY.md) to report a problem.
