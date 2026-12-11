---
name: change-the-scanner
description: 'Change the drift scanner (packages/scan, npm @inregisterai/scan) without breaking its contracts: core stays independent of InRegisterAi, no pitches, golden output on apps/messy-app, the JSON formatVersion, and the Node 22 bundle. Use for any scanner change.'
---

# Change the scanner

The scanner measures drift; it is not the product ([0018](../../../docs/decisions/0018-the-scanner-measures.md)). First check the change is worth more than work on an open gap in the three layers.

## Contracts to keep

1. **Independent core.** Nothing under `packages/scan/src` (outside `presets/inregister.ts`) imports from InRegisterAi. `test/purity.test.ts` holds this.
2. **No pitch.** No `what` or `instead` sentence, and no report text, promotes the product.
3. **Golden output.** `test/golden/` holds the text, JSON and report output on `apps/messy-app`. Change it only when the change is meant, and check the diff is only that.
4. **JSON version.** `formatVersion` rises only when a field is renamed or removed. Adding a field keeps it.
5. **Node 22, no dependencies.** `build.ts` bundles to one file; `test/npm.test.ts` runs it under Node.
6. **Exit codes.** 0 clean, 1 findings blocked (`--fail-on`), 2 a setup problem. A setup problem is never 1.

## Steps

1. A failing test first, beside the behaviour (`test/*.test.ts`).
2. In-repo runs pass `--no-report`, or a plain run writes `drift-scan/`.
3. Update `packages/scan/README.md` (the npm page) and `docs/scanning.md` for any flag, option or output change.
4. Run `bun test packages/scan` and `bun run typecheck`. Report the real output.

## Parked work

Keys, baselines and a CI ratchet are designed and planned under issue #10, tabled behind the three layers.
