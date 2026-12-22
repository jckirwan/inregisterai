# Contributing

Thank you for helping. InRegisterAi is open source under the Apache License 2.0, and so is everything you contribute to it.

## Before you start

- For a bug, open an issue with what you did, what you expected and what happened. A failing `bun run check` or `bun test` output helps most.
- For a new block, a new brand setting or a change to the definition format, open an issue first and say what problem it solves. The format is a shared standard, so changes to it are agreed before they are written.
- For a security problem, do not open an issue. See `SECURITY.md`.
- Every issue and pull request names the box of the architecture it serves: one of the boxes in [decision 0003](docs/decisions/0003-three-layers-each-a-base-plus-an-empty-registry.md), or the registry service, or the scanner. InRegisterAi is not a component library, and this keeps it that way. Read the [decision records](docs/decisions/README.md) for that box first. AI tools: start at [AGENTS.md](AGENTS.md).

## Making a change

```sh
bun install
bun run format definition
bun run check        # 0 errors, 0 warnings
bun run typecheck
bun test             # or bun run test:shards: the same tests, split into shards that run side by side
bun run a11y         # the WCAG 2.2 AA gate, for any change a person can see
bun run live-site    # the site following a local registry over /live: no page error, no blank page
```

Some tests and tools open Chromium (`bunx playwright install chromium`). Node, 20 or later, drives it, so `node` must be on the PATH too.

Every pull request runs these checks on GitHub (`.github/workflows/checks.yml`), the a11y gate included. A `setup` job runs the quick ones, then `bun test` runs in six shards and the a11y gate in its groups, each on a machine of its own. A failing shard keeps its output as an artifact of the run, named after the shard. The `checks` job passes only when the setup job and every shard passed.

`bun run test:shards` and `bun run a11y` run their shards side by side on your machine too, at most about half your CPU cores at once (set `SHARD_JOBS` or `--jobs N` to change it, lower on a busy machine). Each shard's output goes to its own file, and the summary names any shard that failed. When test files are added or grow a lot, `bun run test:shards --save-times` times each file again so the shards stay even.

The `frameworks` job runs `bun run frameworks` in Chromium on every pull request too: the blocks under React and Vue, and the release stylesheet on four host pages (no CSS, Tailwind 3, Tailwind 4, modern-normalize). Branch protection on `main` requires the `checks`, `sign-off` and `frameworks` jobs by name. The `live-site` job runs `bun run live-site`: it starts the registry here, builds the site to follow it, and loads every page in Chromium while values arrive on `/live`, including one for a `changed:` key just after the page lets go of it. Every other job builds the site without a registry, so only this one would see a page go blank from a value drawn wrongly. Requiring `live-site` as well is a repository setting (Settings, Branches, the rule for `main`, required status checks), which only the maintainer can change.

In the pull request description, name the issue it settles with `Closes #N`. The [project board](https://github.com/users/jckirwan/projects/3) then moves that issue to In Code Review while the pull request waits, and to Done when it merges.

Every block must meet WCAG 2.2 Level AA, proved by the gate, and look right in all three sample brands. Every colour, size, shadow and motion a block draws comes from a brand setting, never a value written into the block.

Write in plain words and short sentences, in code comments and in docs alike.

## Signing off your commits

This project uses the [Developer Certificate of Origin](https://developercertificate.org) instead of a contributor agreement. By signing off, you say that you wrote the change, or have the right to submit it, under the project's licence. Add the sign-off with:

```sh
git commit -s
```

That adds a line such as `Signed-off-by: Your Name <you@example.com>` to the commit message. A pull request whose commits are not all signed off cannot be merged.

## Conduct

Everyone taking part follows `CODE_OF_CONDUCT.md`.
