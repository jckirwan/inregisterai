# Running InRegisterAi on Windows

This page is for people who work on Windows. It gives the PowerShell form of every command in the other guides where it differs, and covers running the registry for a long time without Docker.

**Read this first.** This project is developed on macOS and Linux. The commands below were written from the code and from how Windows tools work. They have **not been run on Windows**. Where something is a known risk, it says so. If a step does not work for you, please open an issue and say what you ran and what you saw.

The product's code uses Node's own path functions, and the storage addresses are written to accept Windows paths (see [storage paths](#storage-paths-on-windows)). The parts that are not covered by a test on Windows are listed at the end.

## Install

You need three things.

1. **Git for Windows.** From <https://git-scm.com/download/win>. Then turn off its automatic line ending change, before you clone:

   ```powershell
   git config --global core.autocrlf false
   ```

   The repository keeps LF line endings on every system. Its `.gitattributes` says so, and this setting stops Git from fighting it. Files in a Windows checkout then match what the generated-reference test expects.

2. **Bun for Windows.** In PowerShell:

   ```powershell
   powershell -c "irm bun.sh/install.ps1 | iex"
   ```

   Open a new terminal, then check `bun --version`.

3. **Node 22 or later**, from <https://nodejs.org>. Bun runs the project's scripts. Node runs a release (`dist/release/cli.mjs`) and the accessibility audit. `serve` from a release needs Node 20 or later, and the SQLite store needs Node 22.5 or later when it runs under Node.

Then, as in [getting started](getting-started.md):

```powershell
git clone git@github.com:jckirwan/inregisterai.git
cd inregisterai
bun install
bun run check
```

Run the commands in PowerShell or Windows Terminal. `bun run <script>` runs the scripts in `package.json` through Bun's own shell, so the scripts do not depend on whether you use PowerShell or Command Prompt.

## Commands that differ

Most commands are the same: `bun run check`, `bun run generate`, `bun run find modal`, `bun run docs`, `bun test`, `bun run release`. These differ.

| In the guides | In PowerShell |
|---|---|
| `cp -R definition definition-copy` | `Copy-Item -Recurse definition definition-copy` |
| `rm -rf definition-copy` | `Remove-Item -Recurse -Force definition-copy` |
| `cp .env.example .env` | `Copy-Item .env.example .env` |
| `DATABASE_URL=sqlite:data/r.db bun run serve ...` | `$env:DATABASE_URL = "sqlite:data/r.db"` on one line, then `bun run serve ...` on the next |
| `INREGISTER_URL=https://r.example.com bun run demo:react` | `$env:INREGISTER_URL = "https://r.example.com"`, then `bun run demo:react` |
| `sleep 86400 \| bun run serve ...` | Not needed. Run `bun run serve definition-copy --port 4320` in a terminal you leave open |
| `curl ...` with a JSON body | `curl.exe`, or `Invoke-RestMethod` (see below) |
| `node dist/release/cli.mjs ...` | `node dist\release\cli.mjs ...` (forward slashes work too) |

An environment variable set with `$env:NAME = "value"` lasts for that terminal window. To clear it: `Remove-Item Env:NAME`. In Command Prompt it is `set NAME=value` and `set NAME=`.

Paths can be written with forward slashes in every command here, and in `inregister.json`. Bun, Node and the registry accept `definition/brands/a.css` as well as `definition\brands\a.css`.

### Try the registry on a copy

The same steps as [getting started](getting-started.md#5-start-the-registry-on-a-copy):

```powershell
Copy-Item -Recurse definition definition-copy
bun run serve definition-copy --out generated --port 4320
```

In a second terminal. In PowerShell `curl` is a different command (an alias for `Invoke-WebRequest`), so use `curl.exe`, which Windows 10 and later ships, or `Invoke-RestMethod`:

```powershell
curl.exe http://127.0.0.1:4320/health

$body = @{
  jsonrpc = "2.0"; id = 1; method = "tools/call"
  params  = @{ name = "register"; arguments = @{ brands = @{ a = @{ "--palette-blue" = "#c2185b" } } } }
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Uri http://127.0.0.1:4320/mcp -Method Post `
  -ContentType "application/json" `
  -Headers @{ Accept = "application/json, text/event-stream" } `
  -Body $body
```

The answer is a server-sent event, so PowerShell shows it as text: `event: message` and a `data:` line holding `Accepted. The registry is at version 2. Wrote brands/a.css.` The PowerShell form was not run on Windows.

Clean up with `Remove-Item -Recurse -Force definition-copy`.

## The first time it listens: Windows Firewall

The first time the registry, or a demo's dev server, listens on a port, Windows Defender Firewall may ask whether to allow it. Local mode listens on `127.0.0.1` only, so you can choose to allow it on private networks only, or cancel: it still works on your own machine. A hosted service (`--public`) listens on every address, so it has to be allowed on the network you want to serve. To open a port without the prompt, from an administrator PowerShell:

```powershell
New-NetFirewallRule -DisplayName "InRegisterAi registry" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
```

Change `8080` to your port. Prefer to put the registry behind a reverse proxy that holds ports 80 and 443, and keep the registry's own port closed to the network.

## Docker Desktop

The easiest way to run a registry with HTTPS and a database is Docker Compose in `deploy/`. See [its README](../deploy/README.md) and [self-hosting](self-hosting.md).

- Install **Docker Desktop** and choose the **WSL 2 backend**. The containers are Linux containers.
- Run the commands from PowerShell, in `deploy`:

  ```powershell
  Copy-Item .env.example .env
  # edit .env, then:
  docker compose up -d
  curl.exe -k https://localhost/health
  ```

- If you work inside WSL, keep the repository in the **Linux file system** (for example `~/inregisterai`), not under `/mnt/c`. Reading many small files across that boundary is slow, and `bun install` and `docker compose build` read thousands.
- Port 443 and 80 must be free. IIS or another web server on the same machine will conflict. Stop it, or change the ports in `deploy/docker-compose.yml`.
- To back up the database: `docker compose exec -T postgres pg_dump -U inregister inregister > inregister-backup.sql`. In Windows PowerShell 5, the `>` operator writes UTF-16. Use `| Set-Content -Encoding utf8 inregister-backup.sql` or run the dump inside WSL.

## Running the registry as a service without Docker

You can run the registry as a normal Windows service. The program to run is:

```text
node C:\inregisterai\dist\release\cli.mjs serve C:\inregisterai\definition --public --port 8080
```

Build the release first with `bun run release`. It needs Node 20 or later.

Settings go in environment variables. See [the registry service](registry.md#environment-variables). A minimal set for a service with SQLite:

| Variable | Example |
|---|---|
| `INREGISTER_HOSTS` | `registry.example.com` |
| `INREGISTER_WRITE_KEY` | a long random string |
| `DATABASE_URL` | `sqlite:C:/data/registry.db` |

Two ways to keep it running. Both are described in general terms, because the details depend on the tool you pick.

- **A service wrapper such as NSSM** (the Non-Sucking Service Manager). You give it the program (`node.exe`), the arguments above, the working folder and the environment variables, and it installs a Windows service that starts at boot, restarts the program if it stops, and writes its output to log files. Standard error is where the registry writes what it says, so ask the wrapper to capture it.
- **A scheduled task** that runs at startup. Set it to run whether or not a user is signed in, to restart on failure, and to run with the working folder set to the repository.

Whichever you choose:

- Run it as a user that can write to the definition folder and the data folder, and not as an administrator. The registry writes accepted changes into the definition folder.
- Run **one** copy only. See [one replica only](self-hosting.md#one-replica-only).
- `--public` serves plain HTTP. Put HTTPS in front of it with one of the proxies below.
- Set `INREGISTER_HOSTS` to the name you serve, or every request but `/health` gets `403`.

### In front of it: Caddy for Windows

[Caddy](https://caddyserver.com) runs on Windows as a single program and needs nothing else. The same one-line file as `deploy/Caddyfile` works. With a real name that points at the machine, Caddy gets its own certificate, and it passes the WebSocket at `/live` through as it is:

```text
registry.example.com {
	reverse_proxy 127.0.0.1:8080
}
```

Ports 80 and 443 must reach the machine. Caddy can itself be installed as a Windows service.

### In front of it: IIS

IIS can be the reverse proxy, with extra setup, because the live feed is a WebSocket:

1. Turn on the **WebSocket Protocol** Windows feature (Server Manager, Add Roles and Features, Web Server, Application Development, WebSocket Protocol; or "Turn Windows features on or off" on a desktop edition). Without it, `/live` will not connect and sites will not follow the registry.
2. Install **URL Rewrite** and **Application Request Routing (ARR)**, then in ARR, enable the proxy (Server Proxy Settings, Enable proxy).
3. Add a rewrite rule to your site that sends everything, including `/live` and `/mcp`, to `http://127.0.0.1:8080/{R:0}`.
4. Pass the original host name through to the registry (in ARR, turn on the option that preserves the host header). The registry answers for the names in `INREGISTER_HOSTS` and replies `403` to the rest, so the name it sees must be one you listed.
5. Make sure the proxy is the only thing that adds `X-Forwarded-For`. The registry reads the last entry as the caller's address, for its rate limits.

IIS and Docker's Caddy both want ports 80 and 443. Choose one on a given machine.

## Storage paths on Windows

The `sqlite:` and `file:` storage addresses (see [storage](registry.md#storage)) take Windows paths. These are the forms to use:

| Store | Address |
|---|---|
| SQLite file | `sqlite:C:/data/registry.db` |
| JSON files in a folder | `file:///C:/data/store` |

Both are set in `DATABASE_URL`:

```powershell
$env:DATABASE_URL = "sqlite:C:/data/registry.db"
node dist\release\cli.mjs serve definition --public --port 8080
```

Forward slashes are best. Backslashes work in a `sqlite:` or `file:` address too (`sqlite:C:\data\registry.db`), but need care in some shells. A path with no scheme, such as `C:\data\registry.db`, is refused with a message that says to write `sqlite:` or `file:` in front. A relative path is read from the folder the service runs in. Make the folder first, and give the user the service runs as permission to write to it.

The JSON file store replaces files by writing a temporary file and renaming it. On Windows, something else (an antivirus scanner or an indexer) can have a file open for a moment and make the rename fail. The store waits and tries once more. Keep the data folder out of live scanning and backup-in-place tools if you see save errors in the log.

## Known and untested

- **`apps/react-demo`'s `postbuild` script** is `cd ../.. && bun packages/scan/src/cli.ts ... > /dev/null`. Bun runs package scripts in its own cross-platform shell, which should understand `cd`, `&&` and `> /dev/null`, so `bun run --cwd apps/react-demo build` should work on Windows. It has not been tried on Windows. If it fails, run `bun run --cwd apps/react-demo rspack build` and `bun run report` separately, and please report it.
- **`bun run a11y`** needs Playwright's Chromium (`bunx playwright install chromium`) and has not been run on Windows.
- **Line endings.** The generated files and the checked-in reference use LF. If `bun test` fails the reference test on a fresh Windows clone, check that `git config core.autocrlf` is `false` and clone again.
- **Long paths.** Windows can refuse paths over 260 characters. If `bun install` fails with a path error, turn on long paths (`git config --global core.longpaths true`, and the Windows long paths setting) or clone to a short path such as `C:\src`.

For .NET teams, see [using a registry from .NET](dotnet-and-signalr.md).
