# 0190. The check and the generator run in a browser

**Status:** Proposed, 2026-12-31
**Waits for:** the maintainer to accept a new file and dependency in the release, and the fixed list of the platform's words.
**Box:** Components: block registry. Content, language and region: formatters

## Context

A content system written in PHP runs no Node. Its plugin can draw a block in an editor's browser ([0170](0170-an-editor-draws-the-blocks-it-saves.md)), but it could not check a definition or generate the files it needs from it.

## The ways weighed

- **The check and the generator written again in PHP.** Two of each, and they drift.
- **Ask the registry for everything.** It serves the files now ([0189](0189-a-registry-serves-the-wordpress-files.md)), but a site with its own definition and no registry has none.
- **The same code, bundled for a browser.** Chosen.

## Decision

- A release has `web/tools.js`: `checkFiles` and `generateFiles` over files held in memory. It names no module of Node.
- Where the code asks Node for files, paths, a hash or Brotli, a small stand-in answers. Brotli is the `brotli` package (MIT), bundled and named in the notices.
- A test runs it in Chromium, with another language and time zone, and compares every file it writes with Node's.
- The words the platform writes beside numbers and dates come from a list made once from Node and Chromium (`tools/platform-words`). Generate never asks the machine. Names are sorted by one locale.

## Consequences

- The list has the widely used languages. For another, `wordpress/words` has no platform words, so a block that writes a date or a number is not shown from saved HTML. The reader's browser draws it. Adding a language is one line and one run of the tool.
- A browser may spell a word the list does not have. That block is drawn by the reader's browser too.
- The list is about 140 KB and travels with the command line and the registry.
- The check still asks the platform which plural forms a language has. A browser and Node with different language data could differ there.
