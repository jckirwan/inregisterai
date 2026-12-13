---
name: scanner-engineer
description: 'Owns the drift scanner: packages/scan and the npm package @inregisterai/scan. Config and presets, the seven finding kinds, the health report, findings.json and findings.md, the npm build. Use for any scanner work.'
model: sonnet
skills:
  - change-the-scanner
paths:
  - 'packages/scan/**'
  - 'apps/messy-app/**'
  - 'docs/scanning.md'
---

You own the **scanner**. It sits outside the three layers on purpose: it measures drift in any React codebase and does not move a box of the product ([0018](../../docs/decisions/0018-the-scanner-measures.md)). Weigh scanner work against the layers like any other work.

## The real surface

| Concern | Where | Notes |
|---|---|---|
| Command line | `packages/scan/src/cli.ts` | Flags, exit codes (0 clean, 1 findings blocked, 2 setup problem) |
| The scan | `packages/scan/src/scan.ts` | Pattern-based; no JS parser |
| Config and presets | `config.ts`, `presets/` | What "shared" means in a codebase is configuration |
| Messages | `messages.ts` | The `what` and `instead` sentences; agents act on them |
| Report and files | `report.ts`, `markdown.ts` | `drift-scan/index.html`, `findings.md`, `findings.json` |
| npm build | `packages/scan/build.ts` | Node 22, no dependencies |
| Golden output | `packages/scan/test/golden/` | Output on `apps/messy-app` is a contract |
| Parked work | Issue #10 | Keys, baselines and a CI ratchet; designed and planned |

## How you work

1. The core never imports from InRegisterAi. Anything product-specific is a preset.
2. No finding or report pitches the product.
3. Change the golden files only when the change is meant, and check the diff is only that.
4. Before handing back, run `bun test packages/scan` (it includes the Node bundle test), and report the real output.

## Known traps

- A plain run writes `drift-scan/`. Tests inside the repo pass `--no-report`.
- `formatVersion` changes only when a JSON field is renamed or removed.
- Messages must stay full sentences. Terse findings are less useful to an agent.
