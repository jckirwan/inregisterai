# InRegisterAi

Assertive Interfaces for Agentic Frontends.

InRegisterAi is one design system, written down once and kept as code, that every kind of frontend can use. It keeps apps built with AI tools from drifting apart.

"In register" is the printing term for layers that line up exactly. Layers that have slipped are "out of register".

## What it is

- **The definition.** The design system as plain files: blocks, brands, words in every language, pages, and the contract with a backend.
- **The check.** One command that refuses anything that breaks the rules, and says what to do instead. An invented block, words typed into a page, a brand whose text cannot be read, a link to a page that does not exist, a backend field renamed under a screen.
- **Generators.** They write what each platform needs from the definition. Web gets a stylesheet, the page descriptions and a typed backend client. Swift and MAUI get brand settings and words. Laravel gets words and scales, and takes its looks from the web stylesheet.
- **Accessible atoms, behaviours and compositions.** Atoms are the only coded blocks: standard web elements that draw themselves from a brand's settings. Behaviours (focus, dismiss, select one, and the rest) attach to them, and every larger block and every page is a composition of the two. All of it meets WCAG 2.2 Level AA, proved by a browser gate.
- **A registry service.** AI tools hand it changes over MCP. It runs the check, refuses a change that adds a problem, writes an accepted one to the files, and publishes it over a WebSocket to every site that follows it, which updates live.

## Why

An AI tool is fast and does not remember your design system. Left alone it invents a button, types a colour, or rebuilds a section that already exists. The result is apps that slowly stop matching. Here, the design system is a place the tool can ask ("what already exists that does this job?"), and a door every change goes through, with the rules at the door.

## Try it

You need [bun](https://bun.sh).

```sh
bun install
bun run check                  # Check passed: 0 errors, 0 warnings.
bun run generate
bun run find modal             # the shared list answers: dialog
bun run demo:react             # http://localhost:4301
```

Try a mistake and watch it refuse:

```sh
bun run check:mistake examples/mistakes/hand-rolled-button.json
```

Then start the registry on a copy and watch a page change over MCP with no reload. [Getting started](docs/getting-started.md) takes about ten minutes.

## Documentation

Everything is in [docs/](docs/README.md). The index has a reading order for a developer adding it to a site, a design-system owner, and someone running a registry.

| Read | For |
|---|---|
| [Getting started](docs/getting-started.md) | Clone to a live change |
| [Concepts](docs/concepts.md) | The ideas, one short section each |
| [Architecture](docs/architecture.md) | The four layers and what is built, the packages, and how data flows |
| [Using it in a site](docs/using-in-a-site.md) | The release, plain HTML, React, pages, the backend client, following a registry |
| [Changelog](CHANGELOG.md) | What each release changed, and how to upgrade |
| [Brands](docs/brands.md) | Add a brand, the settings, the floors, motion |
| [How do I](docs/how-do-i.md) | Find the atom, setting or recipe for what you want |
| [Blocks guide](docs/blocks-guide.md) | Add a block, register one from outside |
| [The registry service](docs/registry.md) | Flags, environment, routes, MCP tools, the live socket, storage |
| [Self-hosting](docs/self-hosting.md) | Docker Compose, Render, databases, backups |
| [AI tools](docs/ai-tools.md) | Claude Code, Cursor and any MCP client |
| [Accessibility](docs/accessibility.md) | The WCAG 2.2 AA gate |
| [Windows](docs/windows.md), [.NET and SignalR](docs/dotnet-and-signalr.md) | PowerShell, Windows services, MAUI, Blazor, SignalR |
| [Troubleshooting](docs/troubleshooting.md) | Real errors and their fixes |
| [Reference](docs/reference/blocks.md) | Every block, composition, brand setting and left-out name, written from the definition |

## What is in this repository

| Folder | What it is |
|---|---|
| `definition/` | The sample design system: brands, blocks, compositions, pages, words, contract |
| `registered/` | Blocks registered from outside the product, the way a company registers its own |
| `packages/definition` | Reads a definition and describes its format. The shorthand and `format` |
| `packages/check` | The check |
| `packages/generate` | `generate`, `find`, `docs` and the card schema |
| `packages/web` | The web blocks, the page drawer, the backend contract layer, `followDefinition` |
| `packages/service` | The registry: MCP, pages, the WebSocket, sign-in, storage, and a gateway for site tokens |
| `packages/gateway` | The gateway a site mounts: calls by name, every token on the server, the visitor in an HttpOnly cookie |
| `packages/release` | Builds a release a site can use without this source |
| `packages/scan` | Reads app code and writes the health report |
| `apps/react-demo`, `apps/plain-demo` | Two apps that draw the same definition |
| `apps/messy-app` | Made-up drifted code for the scanner to read. Do not copy anything from it |
| `examples/mistakes/` | Mistakes an AI tool would make, ready to try against the check |
| `deploy/`, `render.yaml` | Self-hosting: Docker Compose with PostgreSQL and Caddy, and a Render blueprint |
| `docs/` | The documentation |

## Commands

| Command | What it does |
|---|---|
| `bun run check` | Refuse a definition that breaks a rule |
| `bun run generate` | Write `generated/` |
| `bun run find <words>` | Search the shared list |
| `bun run format definition` | Rewrite the files in the shorthand (`--long` for the long form, `--check` to only look) |
| `bun run serve definition --port 4320` | Run the registry |
| `bun run release` | Write `dist/release/` |
| `bun run scan <folder>` | Find drift in app code. `bun run report` writes the health report |
| `bun run a11y` | The WCAG 2.2 AA gate |
| `bun run live-site` | The site following a local registry over `/live` in Chromium: fails on a page error or a blank page. `--url <address>` watches a deployed site instead. A page the host's bot protection challenged is a warning, not a failure ([self-hosting](docs/self-hosting.md#watch-a-deployed-site)) |
| `bun run docs` | Write the generated reference in `docs/reference/` |
| `bun test`, `bun run typecheck` | Tests and type checks |

## Status

This is early. The whole loop works on a sample: the definition, the check, the generators, the web blocks, the registry, and sites that follow it live. What is not there yet:

- No real blocks for iPhone or Android. Brand settings and words are written out for Swift and MAUI, words and scales for Laravel, and no more.
- The content system and the backend in the sample are stand-in files.
- The check reads a registered block's code with patterns. It is not a full parser, and it refuses what it cannot read. The scanner reads app code the same way.
- The measures for "nearly the same" are tuned on one sample and need real examples.
- Bold, emphasis and links inside a sentence come only from `rich-text`. Words files cannot carry them yet.
- The Spanish and French text in the sample was written for the demo and should get a native speaker's read.
- A few things are left out on purpose, with the reason written down: [left out on purpose](docs/reference/left-out.md).

## Contributing

Contributions are welcome. Every commit is signed off under the Developer Certificate of Origin (`git commit -s`). See `CONTRIBUTING.md`, and report a security problem privately as `SECURITY.md` says.

## Licence

Apache License 2.0. See `LICENSE`. Every package in this repository, the registry service and its self-hosted setup included, is under it.
