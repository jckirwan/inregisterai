# Self-hosting the registry

This runs the InRegisterAi registry on your own machine or server, with open-source parts only: the registry, PostgreSQL for what is registered, and Caddy for HTTPS. You need Docker with Compose.

## Five minutes

Run these from this folder.

1. Copy the settings and set a database password (letters and digits only):

   ```sh
   cp .env.example .env
   ```

   Then open `.env` and fill in `POSTGRES_PASSWORD`. For a first try that is all you need. Every setting is explained in the file.

2. Start it:

   ```sh
   docker compose up -d
   ```

   The first start builds the registry, so it takes a few minutes.

3. Check it: open <https://localhost/health>. Your browser will warn about the certificate, because Caddy made it itself for local use. Accept it, or run `curl -k https://localhost/health`. You should see `"ok":true` and `"saved":true`. `saved` means changes are being kept in PostgreSQL.

## Putting it on a server

Set `DOMAIN` in `.env` to a name that points at the server, such as `registry.example.com`, and make sure ports 80 and 443 reach it. Caddy then gets a real certificate by itself. Run `docker compose up -d` again.

To let people change the registry, fill in one or both of these in `.env`:

- `INREGISTER_WRITE_KEY` for scripts and CI. Send it as `Authorization: Bearer <key>`.
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `INREGISTER_WRITERS` for people who sign in with GitHub. Make a GitHub OAuth app with the callback URL `https://<DOMAIN>/oauth/github/callback`.

With neither, anyone may read and nobody can change anything.

## Point a site at it

A site follows its registry from the browser. The React demo reads the registry's address from `INREGISTER_URL` when it is built:

```sh
INREGISTER_URL=https://registry.example.com bun run demo:react
```

Use the same `https://` address you opened for `/health`. The site then loads the definition from the registry and updates live over the web socket at `/live` (`wss://`, through Caddy). Set `INREGISTER_BUILD_HOOK` if your site host has a deploy hook and you want the site to build again after every accepted change.

## Connect an AI tool

The registry speaks MCP over HTTP at `/mcp`. For example, with Claude Code:

```sh
claude mcp add --transport http inregisterai https://registry.example.com/mcp
```

Anyone can read through it. To change the registry, the tool signs in with GitHub, or sends the write key as a bearer token.

## Back up

Everything the registry keeps is in the `pgdata` volume. A dump is the easiest copy to keep:

```sh
docker compose exec -T postgres pg_dump -U inregister inregister > inregister-backup.sql
```

To restore into an empty database:

```sh
docker compose exec -T postgres psql -U inregister inregister < inregister-backup.sql
```

`docker compose down` keeps the volume. `docker compose down -v` deletes it, and the registered changes with it.

## Running more than one registry

Run one registry. The people and sites watching for changes over the web socket are held inside the registry process, so a second copy would not tell them about changes made on the first. The database could be shared, but a change made on one copy would only reach the other after a restart. Keep one replica, and let Docker restart it if it stops.

## Which database

`DATABASE_URL` picks where the registry keeps what is registered, by the start of its address:

| Address | Store |
| --- | --- |
| `postgres://` or `postgresql://` | PostgreSQL. What this setup uses by default. |
| `mongodb://` or `mongodb+srv://` | MongoDB. |
| `sqlite:<path>` | One SQLite file. No database service. |
| `file:<folder>` | Plain JSON files in a folder. No database service. |

`MONGODB_URI` still works for MongoDB. Set only one of `DATABASE_URL` and `MONGODB_URI`: setting both stops the registry at start-up with a message. Any other database can be added with a small module of your own: see [packages/service/STORES.md](../packages/service/STORES.md).

### No database service

For a small registry you can skip PostgreSQL. In `.env`, set one of:

```sh
DATABASE_URL=sqlite:/data/registry.db
DATABASE_URL=file:/data/registry
```

Then in `docker-compose.yml`, delete the `postgres` service and the registry's `depends_on`, and uncomment the three `registry-data` lines (the volume mount and the volume itself). The registry's image runs Node 24, which has SQLite built in, so there is nothing else to install. Everything the registry keeps is then in the `registry-data` volume. To back it up, copy the volume's files (for SQLite, stop the registry first or use `sqlite3 registry.db ".backup copy.db"`).
