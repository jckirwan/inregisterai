# 0126. The registry never sends out what fails the check

**Status:** Accepted, 2026-12-26. Built, in issue [#384](https://github.com/jckirwan/inregisterai/issues/384). Replaced in part by [0141](0141-four-rules-that-grew-while-closing-gaps.md)
**Box:** State: the state registry, and the one door.

## Context

[0005](0005-one-door-guarded-by-the-check.md) holds a `register` to the check. Three other ways in did not: content handed to a page at `PUT /content/<page>`, files changed outside a running service, and saved files laid back at start. Each needs the write key or the server, so the question is what is sent, not who sends it. A site keeps its last good definition when it is sent one it cannot draw, but that net is on the site.

## Decision

**The registry keeps serving the last good version, and says why.** "Fails the check" means the change adds an error that was not there before, the same rule a `register` is held to.

- **Handed-in content** gets the check a `register` with the same content in every language would get, also for a page whose content is handed in. A refusal is `422` and lists each problem and its fix. Nothing is sent. A page that takes no content takes none. If a later change makes content that was handed in fail, the page is not drawn again with it: the last drawing stays and the log says why.
- **Outside edits on a hosted registry** (`serve --public`, and its projects) are taken only when they add no error. A file that cannot be read is not taken either. The version does not move, the problems are logged, and `/health` says so in `held`.
- **A change through the door while such files are on disk** is put back and refused when writing it would bring them in. A door change that replaces the broken file is taken.
- **Restore at start.** When the saved files add an error to the ones the service was started with, the saved versions named by the problems are held back, or all of them when none is named. The repository's own files are served for those. The copies stay in the store, and `/health` says so.
- **On your own machine nothing changes.** A file is often broken for a moment while it is typed, so every edit is taken and its problems are shown. There is nothing to set: `--public` is what makes a registry hosted.

## Consequences

- `/health` stays `200` with `ok: true` while something is held, because what is served passes. A `503` would have a host restart the service, and a restart reads the broken files.
- A restart of a hosted registry has no last good version of files already broken on its disk. It starts on them and `/health` answers `503`, as before.
- A release with a stricter check may hold back saved changes. They are not lost, but a later change to the same file replaces the stored copy.
- A change through the door is written from the version being served. It can write over a broken outside edit of the same words file.
- The canned answers in `contract/mock/` are not part of the check, so this does not cover them.
