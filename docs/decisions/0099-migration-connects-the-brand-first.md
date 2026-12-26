# 0099. Migration connects the brand first, then an AI tool moves the components

**Status:** Accepted, 2026-12-26, with the merge of #394. Adds to [0097](0097-migration-may-change-a-site-after-one-yes.md), extends its part 3, what may be written in a site, with the edit of the site's own settings file and the swap of its MUI provider, and replaces its part 7 where it says the bridge follows no registry. Issue [#375](https://github.com/jckirwan/inregisterai/issues/375). Its part 9 changes parts 2 and 4 of 0097: swaps are off unless asked for.
**Box:** UI config and brand: the registry and its subscription, through the migration tool.

## Context

0097 swaps the library components that have one right answer. On real sites that is about 1 use in 100. A rewrite rule for every component that suits one would reach fewer than 5 in 100. The rest needs judgement.

The look is different. Most sites built on shadcn/ui or MUI keep their colours and corners in one place, and most of their screens read them from there. In eight real apps, 57 to 100 in 100 of the places that set a colour did.

## Decision

1. **The brand is connected first, with no screen rewritten.** `migrate` makes the registry the source of the site's own design settings. The old components follow it.
2. **The site's names go into the brand.** A setting the site calls `--primary` is held in the draft brand as `--site-primary`. The site's own file then reads `--primary: var(--site-primary, #1d4ed8)`. The old value stays as the fallback, so the site still draws without the brand.
3. **What a site name means is data in the brand.** Where a setting of the product has the same meaning and the same value, the brand says `--site-primary: var(--color-action)`. Otherwise `--site-*` holds the site's own value. Joining two later is a change in the registry, not in the site.
4. **The first run looks the same.** A name is joined to a product setting only when that changes nothing. A value the check moved is not joined. It goes on the to-do list.
5. **Only the ordinary look is connected.** A dark look keeps its own values, since a brand is one look. So does a value a build must know, such as a screen width.
6. **A MUI theme is followed, not rewritten.** One provider wraps the site's own theme and lays over it only the settings whose value has changed since the migration.
7. **A site follows a registry when it is given one.** `--registry <address>` or one line in the mount folder. Until then it draws from the copied stylesheet.
8. **Components are the AI tool's work.** `migrate` ends with a work list, screen by screen, with the recipe for each part. The tool works through it with the registry's `find`, `get` and `register`. The check and the scan hold it to the rules.
9. **Swaps are asked for.** `migrate` connects the brand and swaps no component. `--swap` turns them on, only where the site can draw the element once mounted, and not on a site with a dark look, since a brand is one look. A trial on a running app showed why: in the dark, swapped labels vanished and a field turned white, buttons and switches changed size, and the CSS grew many times over, to move about 1 use in 100. A mount with no atom holds the brand settings and fonts only.

## Consequences

- A brand change reaches every screen that reads the site's settings, on the first day and with no release of the site.
- `--site-*` settings are not held to the readability floors, since the check cannot know what a site's own name is read against. Only a product setting is. Joining each one is on the work list.
- A second brand must set the same `--site-*` names (IR502), so no name of the site is left empty.
- Colours typed into a screen, and a CSS framework's own scales for type and space, do not follow. The scan counts them.
- Until its components move, a site has a live brand and not yet a design system ([0002](0002-not-a-component-library.md)). The work list says so.
