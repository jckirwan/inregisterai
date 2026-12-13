# 0037. Capture reads the rendered site, apart from draft and fix

**Status:** Proposed, 2026-12-13. Asked for in issue #119. The maintainer accepts or changes it at review.
**Box:** UI config and brand: the brand draft (base UI config, UI config registry). The migration tool itself stays outside the three layers, as [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md) says.

Extends [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md) and [0033](0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md). Both still stand for `draft`, `fix` and `verify`.

## Context

Rebuilding a site with InRegisterAi went best from the rendered page, not by converting its components one at a time. An AI tool asked to rebuild from the page spent most of its effort on measuring: listing each route's sections and reading colours, fonts, sizes and space from computed styles. That is mechanical work with one right answer, so a tool should do it.

[0026](0026-migration-is-a-separate-tool-built-on-the-scan.md) and [0033](0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md) say the migration package reads only `findings.json` and the scanned project's files. Measuring the rendered page needs a third input, a running site, and a browser to read it.

## Decision

- **`migrate capture <url>` reads a running site** in Chromium, at each route and width given, and writes into its own folder: `sections.json`, `styles.json`, a full-page screenshot per route and width (`screens/<route>-<width>.png`, the same names on every run so a pixel diff can compare runs), a draft definition with one brand (`brand/`), and `capture.md`.
- **Capture is its own module, `packages/migrate/src/capture/`.** The command line loads it only when `capture` is asked for. `draft`, `fix` and `verify` never import it and never load a browser, so they still read only `findings.json` and project files. Capture never reads the scanned project. The purity test holds both.
- **The browser driver is a tool for the person migrating.** Playwright stays a development dependency of the repository. Nothing a site installs from the release depends on it, and a test holds that too.
- **The brand draft starts from a base brand and measures over it.** The base is the sample brand whose page colour is nearest the site's, so a dark site starts dark. Each setting is one of three things, and `capture.md` says which: measured on the site, following another setting (a setting the base draws in its action colour follows the site's action colour), or not seen on the site and still the base's value, to be set by eye.
- **The check is the only rulebook.** The draft is checked as it is written. A measured value the check refuses, such as a field edge too pale to see, goes back to the base's value (or its default, when the setting may be left out), and `capture.md` lists it with the check's own reason. When a measured value lands under a step before it on a scale whose steps must grow, the step the site did not set follows the one it did, or, when the site set both, the later one gives way; each move is listed with its reason. The draft always passes the check. Capture carries no copy of a floor or a code: which scales must grow is read from the scales.
- **A value with no setting is never typed in. It becomes a step when it belongs to a scale.** A list of values with no setting was worked round by making one brand per part of the site. So each measured value that belongs to a scale (space, size, leading, tracking, weight, radius, and glow for a shadow on pictures) becomes a step, as [0024](0024-per-use-looks-are-named-steps.md) lets a customer add one: the draft's own `brands/scales.json` adds it and the brand sets it, so the check passes the draft with it. Near values are one step, within a stated tolerance (lengths within 2% or half a pixel). A step takes the next free name, following the scale's naming. A scale whose steps must grow takes new steps only above its top, or fills a step the site gave no value; any other value is a gap. Values that fit no scale (a one-off colour, a family, a case, an edge width, a max width) are gaps, listed in `capture.md` after the steps, each with the nearest setting and why it fits none.
- **Buttons are sorted into kinds.** Each button and button-like link (a link drawn as a pill or a box, on itself or its one child) is primary, secondary, quiet or danger, reading the attributes of a custom element that wraps it too, from its markup, its computed styles and the screenshot, with every piece of evidence shown. One whose evidence does not clearly favour a kind is listed, not guessed. The most frequent look of each kind sets that kind's settings.
- **The tap size is the common control's height.** `--tap-min` is the height most buttons and fields share, or the primary button's when none is clearly most shared, never the smallest and never under the floor of [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md), which capture reads from the check. A button drawn as words alone, as tall as its line, is a quiet button but never sets the tap size. A control clearly smaller is listed as an exception, for a per-use step on that one use, not a change to the brand.
- **A font the site loads is registered by family**, with `"loaded": "site"` and no files ([0036](0036-fonts-follow-the-site-and-files-go-through-register.md)). Its licence cannot be read from the page, so the entry says it is not known yet and `capture.md` asks for it.
- **Built on a release when one is named.** `--library-release` names the released library as `draft` does, and the library's settings, floors and scales hold the draft. With none, the base definition's shared settings, floors, defaults and scales are copied in.

## Consequences

- An AI tool rebuilding a site starts from measurements and spends its effort on judgement: which blocks draw each section, and binding the data.
- The right path is the easy one: every value the site uses is a step to name, each button has a kind to give as its emphasis, and nothing is left that a brand per part of the site would seem to solve.
- A value between two steps of a growing scale cannot be a step, because a site's steps are added after the product's. It stays a gap with the nearest step until scales can take a step in the middle.
- The draft passes the check, but it is not the site's brand until a person has looked at every setting marked as not seen.
- A capture needs Chromium installed (`bunx playwright install chromium`), as `bun run a11y` does. The test job in CI installs it too.
- Hover and focus are read with transitions turned off, so a look that only shows part way through a transition is not seen.
