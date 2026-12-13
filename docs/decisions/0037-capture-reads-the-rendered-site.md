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
- **The check is the only rulebook.** The draft is checked as it is written. A measured value the check refuses, such as a field edge too pale to see, goes back to the base's value (or its default, when the setting may be left out), and `capture.md` lists it with the check's own reason. Capture carries no copy of a floor or a code.
- **A value with no setting is never typed in.** Every colour, size, space, radius, shadow, width and the rest that no setting of the draft holds is listed in `capture.md`, most used first, with an example of where it is used and the nearest colour setting when one is close.
- **A font the site loads is registered by family**, with `"loaded": "site"` and no files ([0036](0036-fonts-follow-the-site-and-files-go-through-register.md)). Its licence cannot be read from the page, so the entry says it is not known yet and `capture.md` asks for it.
- **Built on a release when one is named.** `--library-release` names the released library as `draft` does, and the library's settings, floors and scales hold the draft. With none, the base definition's shared settings, floors, defaults and scales are copied in.

## Consequences

- An AI tool rebuilding a site starts from measurements and spends its effort on judgement: which blocks draw each section, and binding the data.
- The draft passes the check, but it is not the site's brand until a person has looked at every setting marked as not seen.
- A capture needs Chromium installed (`bunx playwright install chromium`), as `bun run a11y` does. The test job in CI installs it too.
- Hover and focus are read with transitions turned off, so a look that only shows part way through a transition is not seen.
