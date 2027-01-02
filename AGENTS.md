# AGENTS.md

Guidance for AI tools working in this repository. People are welcome to read it too. `CLAUDE.md` points here, so this is the one file to keep current.

## What this is

InRegisterAi is **not a component library**. It is a design system delivered as a live service, so that an AI tool can still build quickly but can only build things that fit. It has four layers: the three from [0003](docs/decisions/0003-three-layers-each-a-base-plus-an-empty-registry.md), and a fourth below them from [0054](docs/decisions/0054-a-fourth-layer-content-language-and-region.md). Each is a product **base** plus an **empty registry** the customer fills, all registering into one state registry, checked at one door, and followed live by every site and app.

| Layer | Boxes |
|---|---|
| **State** | UI only (with local state and the overlay stack), API, the gateway and the signed-in visitor (0060), WebSocket, derivations, effects and timing, constraints, the state registry (everything registers here, just in time) |
| **UI config and brand** | Base UI config with conditions, assets (fonts, icons, images), the UI config registry, the assets registry, a subscription |
| **Components** | Atoms, the only coded blocks; behaviours and the behaviour registry ([0053](docs/decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)); the block registry, which holds compositions; the page registry; a subscription |
| **Content, language and region** | Words and languages, formatters, messages, the content registry, a subscription |

The diagram and the gap map, which says what is built, partial or missing, are in [docs/architecture.md](docs/architecture.md#the-four-layers-and-what-holds-them). The reasoning is in records [0003](docs/decisions/0003-three-layers-each-a-base-plus-an-empty-registry.md), [0053](docs/decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0054](docs/decisions/0054-a-fourth-layer-content-language-and-region.md).

## The rule

**Every issue and pull request names the box it serves.** Work that serves no box needs the maintainer's agreement before it starts ([0002](docs/decisions/0002-not-a-component-library.md)). Blocks are the most visible part and the easiest to demo, which is exactly why this rule exists. In the gap map, a row with something missing names an open issue. A closed one does not count.

Before you design anything, read the decision records for the box you are in: [docs/decisions/](docs/decisions/README.md). If your change goes against one, stop and say so. A record is replaced by a new record, never by a quiet change.

Before you build something that seems missing, look in [docs/how-do-i.md](docs/how-do-i.md) and run `bun run find`. Most things are there under another name.

## Who owns what

Specialist agents live in `.claude/agents/`. Pick the one whose box the work is in:

| Work | Specialist |
|---|---|
| State registry, UI-only and API state, keys and owners, just-in-time activation, constraints, live app state, the contract layer | `state-architect` |
| Brand settings, the UI config registry, the assets registry (fonts, icon sets, images) | `brand-architect` |
| Atoms, blocks, compositions, pages, the check's block and page rules, accessibility | `components-architect` |
| The registry service: the door, MCP, storage, sign-in, `/live`, releases | `registry-engineer` |
| The drift scanner, `packages/scan`, `@inregisterai/scan` | `scanner-engineer` |
| Any change, before it merges: does it serve a box and keep the decision records? | `architecture-reviewer` |

Task skills live in `.claude/skills/`: `add-an-atom`, `add-a-check-rule`, `change-the-scanner`, `release-and-deploy`. `.agents/manifest.yaml` routes work for crew orchestrators.

## Where things are

| Folder | What it holds |
|---|---|
| `definition/` | The sample design system as plain files: blocks, brands, words, compositions, pages, contract |
| `packages/definition` | Reads a definition, its types and shorthand, and holds the product's base in `base/`: the base brand config, the neutral brand and the base icons ([0132](docs/decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)) |
| `packages/check` | The check: every rule, each problem with a code, a place and a fix |
| `packages/generate` | Writes what each platform needs, plus `find` and the docs reference |
| `packages/web` | The web target: blocks as custom elements, the page drawer, the contract layer, `followDefinition` and `followRegistry` |
| `packages/service` | The registry: the door, MCP, HTTP, `/live`, sign-in, storage, its gateway for site tokens |
| `packages/gateway` | The gateway a site mounts: calls by name, every token held on the server (0060) |
| `packages/release` | A release a site can use without this source, also built as `@inregisterai/release` on npm (publish it before `migrate`) |
| `packages/scan` | The drift scanner, independent of the rest |
| `packages/migrate` | Starts a site's move from a scan: reads `findings.json`, the site's source and token files, drafts a definition, and fixes and swaps what is certain. It writes to the site only after a yes ([0097](docs/decisions/0097-migration-may-change-a-site-after-one-yes.md)). It runs the scanner as a process and never imports it. `capture` reads a running site in a browser, in its own module |
| `apps/` | Demo apps, and `messy-app`, drifted code for the scanner |
| `recipes/` | Every composition, and variant sets ([0063](docs/decisions/0063-a-variant-is-a-named-look-for-one-block.md), [guide](docs/variants.md)), as a recipe a site registers: the card, `recipe.json` (what it matches in shadcn/ui and MUI, parity), pictures ([0062](docs/decisions/0062-the-product-ships-atoms-and-recipes.md)). Also API and sign-in recipes (`api-*`, `sign-in-*`): code a site adds, which the registry never runs ([0096](docs/decisions/0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md)) |
| `docs/` | Guides, reference (generated), decision records |

## Commands

```sh
bun install
bun run generate            # generated/ is not committed; typecheck reads it
bun run format definition   # rewrite the definition in the shorthand
bun run check               # must say: 0 errors, 0 warnings
bun run docs --check        # the generated reference is current
bun run typecheck
bun test                    # or bun run test:shards: the same tests in shards side by side
bun run a11y                # WCAG 2.2 AA gate, for any change a person can see; its groups run side by side
bun run keys                # keyboard and ARIA of switch, popover, menu and pagination in Chromium
bun run sheet-cost          # the atoms' stylesheet stays cheap on a very large page, in Chromium
bun run size                # what a site downloads before its first paint, gzipped, within tools/size/budgets.json
bun run parity              # each recipe's parity figures, measured again beside the library's component, in Chromium
bun run live-site           # the site following a local registry over /live, in Chromium: no page error, no blank page
bun run sign-in --keycloak  # both sign-in recipes with a real provider, Keycloak in a container, in Chromium. Needs Docker
bun run state-cost          # a state change touches only the parts that read it, within tools/state-cost/budgets.json, in Chromium
bun run idle-cost           # a page left alone comes to rest, within tools/idle-cost/budgets.json, in Chromium
bun run wake-cost           # waking a page a server drew, on a slow phone, within tools/wake-cost/budgets.json, in Chromium
```

A test or tool that opens a browser imports `chromium` from `tools/browser/playwright.ts`, so that Node drives it: driven from Bun it hangs at random. Node 20 or later must be on the PATH, and `tools/browser/browser.test.ts` holds the rule.

Report the real output of these, not what you expect them to say. The sharded runs take at most about half the CPU cores at once; on a busy machine set `SHARD_JOBS` lower, since a starved browser makes the gate flaky.

## How changes get in

- Branch from `main`. Never push to `main`; it is protected.
- Every commit is signed off (`git commit -s`), for the Developer Certificate of Origin. CI fails a pull request with an unsigned commit.
- The pull request description says `Closes #N`. The project board then moves the issue to In Code Review, and to Done when it merges.
- The maintainer merges. An AI tool never merges its own pull request.
- Deploy order: the registry (Render) first, then the site (Vercel). The site follows the registry, so a site ahead of its registry shows the old definition. `.github/workflows/deploy.yml` keeps this order on every push to `main`: it deploys the registry, waits until `/health` reports the new commit, then deploys the site. Once the site is out, it runs `bun run live-site --url https://www.inregisterai.dev` for about 30 seconds, and a page error or a blank page fails the run. Vercel does not deploy `main` on its own (`vercel.json`).

## Writing

- Plain words, short sentences, one idea each. No jargon a reader would not say aloud.
- No em dashes.
- Nothing from any other codebase: no code, names or numbers from elsewhere. Ideas only, written for this project.
- One exception, where matching is the job. Recipes, `recipe.json`, variant sets and the migrate tool, with the bridge it writes into a site, may name the kit and the component they match, and give its measured figures ([0062](docs/decisions/0062-the-product-ships-atoms-and-recipes.md), [0063](docs/decisions/0063-a-variant-is-a-named-look-for-one-block.md)). No copied code, there or anywhere.
  - The MCP `find` description in `packages/service/src/mcp.ts` says recipes match shadcn/ui or MUI. That is how a tool finds one. Keep it.
  - The layout atoms `container`, `columns` and `masonry` name Tailwind's breakpoints and its way of writing columns, on purpose: a writer needs the format.
  - `tools/parity` measures recipes against the kits, so it names them and imports their components when it runs. It keeps none of their code ([0166](docs/decisions/0166-parity-is-measured-in-the-repository.md)).
  - `tools/kit-names/kit-names.test.ts` searches the definition and the product's code. Docs and decision records may discuss kits.
- No text typed into a block, and no colour or size typed into one. Words come from content, looks from brand settings.
