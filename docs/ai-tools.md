# AI tools

The registry gives an AI tool three things over MCP: a way to look things up (`find`), a way to read them (`get`), and a way to change them (`register`). The tool does not edit the definition files by hand. It hands the registry a change, the registry runs the check, and the tool is told at once whether the change was accepted. This page shows how to connect a tool and how an agent should work.

The tools and their inputs are in [the registry service](registry.md#the-mcp-tools). To clear scanner findings with an agent, see [Migrating a drifted app](migrating.md). When a block seems to be missing, [How do I](how-do-i.md) lists what is there under another name.

## Connect over standard input and output

The tool starts the registry as a child process, on your machine, against your definition folder. Nothing listens on the network.

**From this repository**, in the project's `.mcp.json` (read by Claude Code and by other tools that use the same file):

```json
{
  "mcpServers": {
    "inregister": {
      "command": "bun",
      "args": ["packages/service/src/cli.ts", "definition", "--out", "generated"]
    }
  }
}
```

**From a release**, in a site that has no product source (Node 20 or later):

```json
{
  "mcpServers": {
    "inregister": {
      "command": "node",
      "args": ["vendor/inregister/cli.mjs", "serve", "definition", "--out", "src/inregister"]
    }
  }
}
```

With Claude Code you can add the same server from the command line:

```sh
claude mcp add inregister -- node vendor/inregister/cli.mjs serve definition --out src/inregister
```

`--out` makes the registry write the generated files when it starts and again after every change, so your build picks the change up. Add `--port 4320` to also serve pages and the live WebSocket on your machine while the tool works.

This registry writes into `definition`. Point it at a copy if you want to try it first (see [getting started](getting-started.md#5-start-the-registry-on-a-copy)).

## Connect over HTTP

A registry that is running elsewhere, or locally with `--port`, speaks MCP over HTTP at `/mcp`.

**Claude Code:**

```sh
claude mcp add --transport http inregisterai https://registry.example.com/mcp
```

Then run `/mcp` inside Claude Code and choose to sign in. A registry with GitHub sign-in sends you to its consent page, then GitHub, and the tool receives a token. See [signing in](registry.md#writing-the-write-key-and-sign-in).

To use the write key instead (scripts and CI):

```sh
claude mcp add --transport http inregisterai https://registry.example.com/mcp \
  --header "Authorization: Bearer $INREGISTER_WRITE_KEY"
```

**Cursor.** In `.cursor/mcp.json`, or Cursor's MCP settings, add the server by address, or by command for the standard input and output form:

```json
{
  "mcpServers": {
    "inregisterai": { "url": "https://registry.example.com/mcp" },
    "inregister-local": { "command": "bun", "args": ["packages/service/src/cli.ts", "definition", "--out", "generated"] }
  }
}
```

Check your version of Cursor for how it passes headers or starts a sign-in. The registry's side is the same for every tool.

**Any MCP client.** The service is a standard MCP server over streamable HTTP. Without a sign-in, a client can call `find` and `get`. A call to `register` with no sign-in gets `401` and a `WWW-Authenticate` header whose `resource_metadata` points at `/.well-known/oauth-protected-resource/mcp`, which is how a client starts the OAuth sign-in. Send `Authorization: Bearer <token or write key>` to write. A local registry started with `--port` lets any caller on the machine write.

Check the connection by asking the tool to `find` something, or call `/health`.

## What an agent should do

These are the rules to give an agent. They are short on purpose.

1. **Find before building.** Call `find` with what you need, such as `download link`, before making anything. The block or composition may already exist. A name people use for it may be on the card as another name: `find modal` answers `dialog`.
2. **Read before editing.** Call `get` on the page or composition. It returns an outline with an address on every placed block. Make edits at those addresses. Do not send a whole card when a small edit will do.
3. **Name a recipe, do not copy it.** `register` takes `{ "recipes": ["dialog", { "name": "data-grid", "as": "orders-grid" }] }`. The answer says what each one takes.
4. **Register instead of editing files.** Call `register` with the change. It is checked before anything is written. Do not edit the definition files by hand, and there is no need to run the check afterwards: an accepted change has passed it.
5. **Send words with their translations.** A new word needs its text in every language, in the same change. A page never holds words typed in: use `#key` for a shared word, or `@content.x` for page content.
6. **Use brand settings, never values.** A colour, size or timing is a setting in a brand, never typed into a block or a page.
7. **One call can carry several parts.** New words and the edit that uses them go together. A change is all or nothing.
8. **Read a refusal and fix it.** Do not retry the same change. See below.
9. **Know the limit.** `register` changes pages, compositions, words, brands, content and contract items. It does not write code for a new coded block. That is registered from a folder (see [the blocks guide](blocks-guide.md)).

A short prompt that works well in a project's `CLAUDE.md` or rules file:

```text
The design system lives in the InRegisterAi registry (MCP server "inregister").
Before building any screen, call find to see what exists, and get to read the page.
Change pages, words and brands with register. Never edit definition/ by hand.
Never type words, colours or sizes into a page: use words (#key), content (@content.x) and brand settings.
```

## What a refusal looks like

A refusal is marked as an error and starts `Refused. Nothing was written.` Then each problem is a line with its code, where it is, what is wrong, and what to do:

```text
Refused. Nothing was written.
- IR101 pages/how-it-works.json: composition[0].slots.main[0].slots.items[2]: "how-it-works-page" uses a block called "primary-button", which is not in the shared list. Fix: Use a block that already exists. The closest are "button" (Starts an action when pressed), "icon-button" (A button that shows only an icon. Its spoken label is required), "close-button" (Closes the dialog or panel it sits in. Its spoken label is required).
```

```text
Refused. Nothing was written.
- IR505 brands/a.css: --button-text on --button-surface: In brand "a", "--button-text" (#c2185b) on "--button-surface" (#c2185b) has a contrast of 1.00. The least allowed is 4.5. ... Fix: Pick a darker or lighter colour for one of the two, until the contrast is at least 4.5.
```

Problems that come before the check, such as an address in an edit that does not exist, are `IR900`:

```text
- IR900 how-it-works-page at "9.9": There is no placed block at "9.9". Fix: Use get with the name "how-it-works-page" to see its outline and addresses.
```

The codes and what fixes them are in [troubleshooting](troubleshooting.md). An agent can try a mistake safely against the local check first: `bun run check:mistake <file>`, with the examples in `examples/mistakes/`.

## After a migration

`migrate` leaves a work list in `drift-scan/left-to-do.md` ([migrating](migrating.md#then-your-ai-tool)). At its top are the commands that connect your tool to the registry of the draft. From a release installed in the site they are:

```sh
claude mcp add inregister -- npx --no-install inregister serve ../my-site-inregister --out src/inregister
```

```json
{
  "mcpServers": {
    "inregister": { "command": "npx", "args": ["--no-install", "inregister", "serve", "../my-site-inregister", "--out", "src/inregister"] }
  }
}
```

The registry offers two prompts, which are not tools, so the tool list stays at three:

| Prompt | Give it | It returns the steps to |
|---|---|---|
| `migrate-screen` | `file`, and if you like `parts`: the lines under that file in the work list. Left out, the steps say to read them there | Move one file into the definition and swap it over |
| `migrate-finding` | `kind`, `file`, `line`, `what`, `instead` | Clear one scanner finding |

What you give a prompt is shown to the agent as quoted data, cut to a cap, since it comes from your site's own files.

## The files stay the source of truth

The registry writes the same plain files a person would. The command line and a build work the same with no service running. A person reviews an agent's changes as a normal diff to `definition/`.
