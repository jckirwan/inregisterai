# Migrating a drifted app

The scanner shows how far an app has drifted ([scanning](scanning.md)). This page is the loop that pays the drift down with an AI tool and the registry, one finding at a time. The reasoning is in decision 00XX.

The AI tool asks before it builds. For each finding it looks in the shared list first, uses what is there, and registers only what is missing, through the one door.

## What you need

- The registry connected to your AI tool ([AI tools](ai-tools.md)), with a write key or sign-in so `register` works.
- The scanner, with the definition: `--definition definition`.
- A baseline ([scanning](scanning.md#use-it-as-a-ratchet-in-ci)), so progress shows.

## The loop

1. Scan and write the findings: `bun run scan <folder> --definition definition`. This writes `drift-scan/findings.md` and `findings.json`. Write a baseline once: `--write-baseline drift-baseline.json`.
2. Pick one page, and take its findings in order. Work page by page, not all at once.
3. For one finding, ask the registry for the steps. In an MCP client, use the prompt `migrate-finding` with the finding's `kind`, `file`, `line`, `what` and `instead`. The steps are:
   1. Read the code and decide what job it does.
   2. `find` the job. The block may already exist.
   3. `get` the best match, to see its settings, words and slots.
   4. Replace the hand-built code. If the shared list lacks a word key or a call, `register` it first.
   5. Change the app's code. `register` changes the registry, never the app.
   6. Scan again. The finding must be gone, and none may have appeared in that file.
   7. Run the check. It must pass.
   8. If either fails, or the right replacement is not clear, undo the edit and leave the finding for a person.
4. When a page is clear, write the baseline again: `--write-baseline drift-baseline.json`. The baseline shrinks, and `--baseline drift-baseline.json --ratchet` in CI keeps the gain.
5. Take the next page.

## When a finding is done

Both must be true:

- The re-scan does not report it, and reports no new finding in that file.
- The check passes.

Anything else is not done. The agent leaves the finding for a person and says why.

## What suits the loop, and what does not

| Kind | Usually |
|---|---|
| `typed-in-words` | Fits. Use a word key, or register the words in every language |
| `hand-written-call` | Fits when the call is in the contract, or can be registered |
| `hand-rolled-control` | Fits when `find` returns a block for the job |
| `likely-copy` | Fits when one shared block can replace both copies |
| `typed-in-colour` | Fits when a brand setting matches. A new setting is a design choice for a person |
| `accessibility-gap` | Fits when a shared block carries the label and focus rules |

## Check the loop works

`packages/service/test/migration-loop.test.ts` runs a scripted MCP client through the loop on a copy of `apps/messy-app`: the prompt, `find`, `register`, the edit, the re-scan and the check. It proves the steps without a model. A refused change writes nothing.
