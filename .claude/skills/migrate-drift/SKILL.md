---
name: migrate-drift
description: 'Clear drift findings from the scanner one at a time with find, get and register: ask the registry first, change the app, re-scan, check, and stop for a person when unsure. Use when handing findings.md to an AI tool.'
---

# Migrate drift

The full loop is in `docs/migrating.md`. The reasoning is decision 00XX. The registry also serves it as the MCP prompt `migrate-finding`.

For each finding, on one page at a time:

1. `find` the job the code does before building anything. `get` the match.
2. Replace the hand-built code with the shared block, setting, word key or call. If the shared list lacks a word key or a call, add it with `register`. Never edit the definition files by hand.
3. Change the app's code yourself. `register` never touches the app.
4. Scan again. The finding must be gone and no new one may appear in that file. Run the check. It must pass.
5. If either fails, or the replacement is not clear, undo the edit and leave the finding for a person. Do not guess.
6. When a page is clear, write the baseline again.

Do not add a colour, size or text to a block. A missing brand setting is a design choice for a person.
