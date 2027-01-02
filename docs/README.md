# InRegisterAi documentation

InRegisterAi keeps a design system as plain files, checks every change against rules, writes out what each platform needs, and can serve the system live to AI tools and sites. This is the index. Start with [getting started](getting-started.md) if you want to see it work in ten minutes.

## Guides

| Page | What it covers |
|---|---|
| [Getting started](getting-started.md) | From clone to a live change on screen, in about ten minutes |
| [Concepts](concepts.md) | The ideas in one short section each: the definition, levels, brands, the check, the registry |
| [Architecture](architecture.md) | The four layers, a diagram of their boxes and what holds each box today, the packages, and how data flows to every target and a live site |
| [Using it in a site](using-in-a-site.md) | The release, blocks in plain HTML and React, drawing pages, the backend client, following a registry |
| [Drawing pages on a server that is not JavaScript](server-rendering.md) | A PHP, .NET or Ruby site sends finished pages: the drawing service, a client in PHP, and what keeps a visitor's data on the machine |
| [Drawing public blocks on another machine](hosted-drawing.md) | For a site whose host has no Node: how to set up a drawing service of your own for published content, on Render, Fly.io or Docker. Off by default and waiting for a decision ([0149](decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md)) |
| [Files for a WordPress site](wordpress.md) | For someone who writes a WordPress plugin: the files `generate` writes, how the editor's browser draws a block when a post is saved, and how to check that HTML. There is no plugin yet |
| [Sign-in and the gateway](sign-in.md) | Session sources for an API, a gateway that holds every token, pages that need a signed-in visitor, sign-out |
| [Variants](variants.md) | Named looks for one block, made only of brand steps; how to register and pick one |
| [Brands](brands.md) | Add or change a brand, every setting by purpose, the readability floors, motion |
| [How do I](how-do-i.md) | Find the atom, setting or recipe for what you want |
| [Blocks guide](blocks-guide.md) | Add a coded block, register one from outside, write a composition, and test it |
| [The registry service](registry.md) | `serve`, every flag and environment variable, every route, the three MCP tools, the live socket |
| [Self-hosting](self-hosting.md) | Docker Compose, Render, choosing a database, backups, upgrades, watching a deployed site |
| [AI tools](ai-tools.md) | Connect Claude Code, Cursor or any MCP client, and how an agent should work |
| [Accessibility](accessibility.md) | The WCAG 2.2 AA standard, `bun run a11y`, and what a block author must do |
| [Scanning](scanning.md) | `bun run scan` and the health report for an app that has drifted |
| [Migrating from a scan](migrating.md) | Draft a definition from a scan, fix what has one right answer, and clear the rest with an AI tool over MCP |
| [Troubleshooting](troubleshooting.md) | Real errors from the check and the service, and what fixes them |
| [Windows](windows.md) | PowerShell forms of the commands, Docker Desktop, running the registry as a Windows service, IIS and Caddy |
| [.NET and SignalR](dotnet-and-signalr.md) | Following a registry from MAUI, Blazor and ASP.NET Core, writing to it from C#, and when SignalR fits |

## Reference

| Page | What it covers |
|---|---|
| [The definition format](definition-format.md) | Every file in `definition/`, the shorthand, nodes, binds, words, contract |
| [How it works](how-it-works.md) | One page followed from its files to the pixels on screen |
| [Blocks](reference/blocks.md) | Every coded block: settings, words, slots, events, other names, who can draw it |
| [Behaviours](reference/behaviours.md) | Every behaviour: what it reads and raises, the ARIA it keeps true, its keys and the WCAG criteria it meets |
| [Compositions and pages](reference/compositions.md) | Every composition and page, and what each is made from |
| [Brand settings](reference/brand-settings.md) | Every brand setting with each sample brand's value, and the readability floors |
| [Left out on purpose](reference/left-out.md) | What the list does not have, why, and what to use instead |
| [Decision records](decisions/README.md) | Every decision that shapes the product, why it was made, and the box of the architecture it serves |

The five pages under `reference/` are written by `bun run docs` from the definition. Do not edit them by hand. A test fails when they are out of date.

## Where to start

### You are adding it to a site

1. [Getting started](getting-started.md)
2. [Concepts](concepts.md)
3. [Using it in a site](using-in-a-site.md)
4. [Blocks](reference/blocks.md), to see what you can draw
5. [AI tools](ai-tools.md), if an AI tool will build your pages
6. [Troubleshooting](troubleshooting.md), when the check says no
7. [Windows](windows.md) or [.NET and SignalR](dotnet-and-signalr.md), if you work on Windows or in .NET

### You own the design system

1. [Concepts](concepts.md)
2. [The definition format](definition-format.md)
3. [Brands](brands.md) and [Brand settings](reference/brand-settings.md), then [Variants](variants.md)
4. [Blocks guide](blocks-guide.md)
5. [Accessibility](accessibility.md)
6. [Scanning](scanning.md), to measure how far an app has drifted
7. [Left out on purpose](reference/left-out.md)

### You are running a registry

1. [Getting started](getting-started.md), to see the service work on your machine
2. [Architecture](architecture.md)
3. [The registry service](registry.md)
4. [Self-hosting](self-hosting.md) and [deploy/README.md](../deploy/README.md), and [Windows](windows.md) if the server is one
5. [AI tools](ai-tools.md), to connect people to it
6. [Troubleshooting](troubleshooting.md)

Also see [CONTRIBUTING.md](../CONTRIBUTING.md) to help build it, and [SECURITY.md](../SECURITY.md) to report a problem.
