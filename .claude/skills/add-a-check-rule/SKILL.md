---
name: add-a-check-rule
description: 'Add a rule to the check, the guard at the registry door: pick the area and code, write a plain message and fix, add a mistake file that proves it fires, and document it. Use whenever a decision needs enforcing for every writer, people and AI tools alike.'
---

# Add a check rule

Rules live in the check because the check runs at the one door every change comes through ([0005](../../../docs/decisions/0005-one-door-guarded-by-the-check.md)). A rule kept only in a block, a page or a tool does not hold for everyone.

## 1. Pick the area and code

Codes are `IR` plus three digits; the first digit is the area, from `AREAS` in `packages/check/src/problem.ts`:

| Digit | Area | File |
|---|---|---|
| 1 | Shared list and structure | `structure.ts` |
| 2 | Text and words | `text.ts` |
| 3 | Binding | `fields.ts` |
| 4 | Duplicates | `duplicates.ts` |
| 5 | Brands | `brands.ts` |
| 6 | Contract | `contract.ts` |
| 7 | The registry | `registry.ts` |

A new area (assets, for example) gets the next digit in `AREAS`. Take the next free number in the area.

## 2. Write the message

Use `error(code, message, where, fix)` or `warning(...)` from `problem.ts`.

- `message`: one plain sentence saying what is wrong, naming the thing.
- `where`: the file relative to the definition, plus the path inside it when useful.
- `fix`: one plain sentence saying what to do instead. An AI tool acts on it in the same turn, so name the block, setting or call to use.

## 3. Prove it fires, and only when it should

1. A failing test first, in `packages/check/test/<area>.test.ts`.
2. A mistake file in `examples/mistakes/<what-goes-wrong>.json` (an overlay on the sample), plus its expected codes in `packages/check/test/mistakes.test.ts`. Try it with `bun run check:mistake examples/mistakes/<file>.json`.
3. The sample itself must still pass: `bun run check` says `0 errors, 0 warnings`.

## 4. Document it

Add the real message and what fixes it to `docs/troubleshooting.md`. Then run `bun test`, `bun run typecheck` and `bun run docs --check`, and report the real output.

If the rule refuses definitions written for an older release, say in its decision record whether `migrate upgrade` handles it. If one right answer exists, add it to `packages/migrate/src/upgrade.ts` with a test.
