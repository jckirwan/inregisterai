# 0027. The migration loop is a prompt and a guide, not a fourth tool

**Status:** Accepted, 2026-12-13 (by recommendation; the maintainer confirms at review)
**Box:** The registry service: MCP (state layer, state registry)

## Context

The scanner finds drift ([0018](0018-the-scanner-measures.md)). Many findings are "fairly sure" fixes: the right replacement is clear to a person or an AI tool reading the code, but too dependent on context for a safe codemod (#28). The registry already answers `find`, `get` and `register` over MCP, and `findings.md` is written to be handed to an AI tool. What was missing was a defined loop that joins the two.

Questions the loop raises: where it lives, who changes what, and when a finding counts as done.

## Decision

- **The loop is a prompt and a guide.** The registry offers one MCP prompt, `migrate-finding`, and `docs/migrating.md` describes the loop. The list of tools stays at three: `find`, `get`, `register`. A prompt costs the agent nothing until it is used, so it does not break the short-list rule.
- **The prompt reads and writes nothing.** It turns one scanner finding (kind, file, line, what, instead) into numbered steps. It works for every finding kind and needs no scanner code, so the scanner stays independent of InRegisterAi ([0018](0018-the-scanner-measures.md)).
- **The agent edits the app's code; the registry changes only through `register`.** The registry never touches the app. Anything the app needs that the shared list lacks, such as a word key or a call, goes in through the one door and the check ([0005](0005-one-door-guarded-by-the-check.md)).
- **Done means two things.** The re-scan no longer reports the finding (and adds none in that file), and the check passes. Otherwise the agent undoes its edit and leaves the finding for a person. It never guesses.
- **One finding at a time, page by page.** After each cleared page the baseline is written again, so the baseline shrinks and the ratchet holds the gain.
- **It is proved without a model.** A test runs a scripted MCP client through the loop on a copy of `apps/messy-app`.

## Consequences

- Any MCP client can run the loop. A skill file for Claude Code repeats the same steps.
- Kinds that need a design choice (a colour with no matching setting, a block that does not exist yet) stop the loop and wait for a person.
- A new finding kind needs no change here: unknown kinds get the general steps.
