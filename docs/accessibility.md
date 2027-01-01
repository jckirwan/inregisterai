# Accessibility

Every block must meet **WCAG 2.2 Level AA**, and it is proved by a gate that runs a real browser against the real blocks. This page covers the standard, how the gate works, how the readability floors fit in, and what a block author must do.

## The standard

WCAG 2.2 Level AA is the one bar for every block, in every sample brand, language and width. It is not a goal that some blocks reach. A change that a person can see must pass the gate before it is merged (see `CONTRIBUTING.md`).

Three layers hold it:

1. **The check** refuses things that can never be accessible, before anything is drawn. A field with no label (IR118). An icon button, an image or a player with no words for a screen reader (a required text slot, IR203). A page that does not have exactly one top-level heading is held by a test. A brand whose text cannot be read (IR505). A block that hand-rolls its own button or field (IR706).
2. **The blocks** are built on the browser's own elements, so the keyboard, focus and screen readers work as people expect.
3. **The gate** (`bun run a11y`) measures what is really drawn.

## The gate

```sh
bun run a11y [section[,section]] [--group name] [--serial] [--skip-build] [--jobs N]
```

It builds the React demo, serves the build on a free port, and runs the audit in a headless Chromium. It exits 1 on any failure and prints `WCAG 2.2 AA gate passed: 0 failures` when there are none. Every process it starts (the server, the audit and its browser) is stopped when it finishes, on success, on failure and on Ctrl-C.

It needs the Playwright browser installed once: `bunx playwright install chromium`.

With no section, it builds once and then runs the sections in groups side by side (`tools/a11y/groups.ts`), each group with its own server and browser. At most about half the CPU cores run at once; set `SHARD_JOBS` or `--jobs N` to change that, lower on a busy machine, since a starved browser makes the gate flaky. Each group's output goes to `tools/a11y/out/a11y-<group>.log` and its reports to `tools/a11y/out/<group>/`, and the summary names any group that failed. `--group name` runs one group (CI runs each on a machine of its own), and `--serial` runs every section in one browser, one after another.

While you add a brand setting, `A11Y_LIVE_ONLY=--one,--two A11Y_BRANDS=a bun run a11y live` tries those settings alone, in seconds. The `live` section fails a setting the atoms page reads but does not show, so a new setting may need an example there. CI tries them all.

`--skip-build` reuses the last build in `apps/react-demo/dist`. Reports are written as JSON to `tools/a11y/out/`, which git ignores.

The sections:

| Section | What it does |
|---|---|
| `axe` | Runs axe-core on every route, in every brand, language and width: routes `/`, `/how-it-works`, `/demo/signup`, `/demo/pricing`, `/demo/team`, `/atoms`, `/atoms-more`, `/atoms-screen` and `/starting-from-a-scan`; brands `a`, `b` and `c`; languages `en`, `es` and `fr`; widths 1440 and 320. The rules are the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa` |
| `states` | Opens every block that opens (dialogs, drawers, a lightbox's full view, menus, popovers, comboboxes, disclosures, the navbar's folded panel at 320) and runs axe again with it open |
| `checks` | Scripted checks axe cannot do: focus is visible, has enough contrast and is not covered (2.4.7, 2.4.11); targets are at least 24 by 24 CSS pixels or spaced (2.5.8); non-text contrast of field edges, ticks, sliders and icons (1.4.11); reflow at 320 wide (1.4.10); text spacing (1.4.12); content on hover or focus such as a tooltip stays visible and hoverable (1.4.13) |
| `controls` | Samples the pixels of ticks, switches, sliders and field edges, so a control drawn in a way the page's styles do not show still has to be visible |
| `bands` | Puts every block inside the strong and inverse tones of a band, in every brand, and checks contrast and axe again |
| `panels` | In every brand, at 1440 and 320: every picture on the page completes, so a lazy picture in a hidden tab panel or a shut full view never keeps the page waiting; a tab panel's picture loads when the panel opens; tabs set to scroll stay on one line in the face named; a dialog at a height step is that tall, blurs the page behind it, draws its title's case and takes focus; an inverse drawer sits on the page's text colour; a lightbox opens with focus inside and its picture loaded, is named, and closes on Escape and on a press outside, with focus back on its button |
| `all` | All of the above. The default |

A section name alone runs just that section: `bun run a11y bands`, or several joined by commas: `bun run a11y bands,motion`. Running one section is faster while you work. Run `all` before you finish.

## Readability floors and the gate

The floors in `brands/floors.json` are the quick, early version of the same rule. The check measures settings in every brand with no browser, so a brand that cannot pass is refused in a second. The gate then measures what is drawn, including colours made by mixing and states a floor cannot name. Both must pass. See [brands](brands.md#the-readability-floors) and the floors table in [brand settings](reference/brand-settings.md#readability-floors).

A floor cannot measure a gradient, so a title drawn with `--title-fill` is not checked by it.

## What a block author must do

- **Use the browser's element** where there is one: `button`, `a`, `input`, `select`, `dialog`, `details`, `label`. The check refuses a hand-rolled one (IR706).
- **Give every control a name.** A required text slot for anything with no visible words: an icon button, a close button, an image's description, a status dot, an avatar's name, a progress bar's label. A screen reader needs words, and a page cannot leave them out.
- **Keep focus visible** and keep it where the person left it. The shared `ir-focus` utility draws the ring from the brand's text colour, which a floor holds readable on the page and on a field. Code that moves focus calls `moveFocus` (`packages/web/src/quiet-focus.ts`): after a tap or a click it draws no ring, which Safari would, and the first key press brings the ring back.
- **Keep targets large enough.** `--tap-min` is the least size of anything pressed. Each brand sets its own, at 24px or more (WCAG 2.2 AA 2.5.8). The sample sets 44px. Size a control from `--tap-min`, never from a number, so it holds in a brand that picks 24px. The gate measures every target at 24px too, and a target under 24px passes only by the spacing exception ([0029](decisions/0029-tap-targets-the-aa-floor-and-a-brand-choice.md)). A new pressed block takes `"tap?": "scale:tap"` on its card and sizes its control from `--tap-min`; a use that names a step then sets `--tap-min` for that block from the brand's step, never under 24px ([0038](decisions/0038-a-tap-size-for-one-use.md)).
- **Never depend on hover.** Content that shows on hover or focus must stay until dismissed, be hoverable, and be reachable from the keyboard (1.4.13). This is why there is no hover card (see [left out on purpose](reference/left-out.md)), why the tooltip shows on focus as on hover and stays while pointed at, and why a toast waits while pointed at or focused, never goes under the brand's least time, and always has a close button ([0061](decisions/0061-a-toast-that-waits-for-the-reader.md)).
- **Never make dragging the only way** (2.5.7). A drawer sheet can be pulled closed, and the close button and Escape do the same. The sortable list can be pulled, and its move up and move down buttons, Alt with the Up and Down keys, and a spoken "Position 2 of 5" do the same. It is a composition (#174): its items are keyed, so the runtime draws them in the shown order, and Tab and a screen reader follow it. A move button at an end is inert in its place, and focus stays on the button used, or the other one of the same item at an end. A card whose code drags says so in `drag`, and names the other way (IR130).
- **Work at 320 wide**, with no sideways scrolling and no clipped text when text spacing is raised.
- **Honour reduced motion.** Take timing from the motion settings and shared motion utilities. A person who asked their device for less motion gets none.
- **Set text with `textContent`**, keep words out of the code, and tell a screen reader about changes it cannot see with `announce`.
- **Look right in all three brands**, including the dark one. A block that is fine in a light brand can fail in `c`.
- **Run the gate** for any change a person can see: `bun run a11y`.

## A known limit

The date, time, colour and file fields are the browser's own controls. They do not take a brand's look, and the browser supplies a few words itself, such as its messages for a field filled in wrong. They are labelled and keyboard operable like any native control.

See also [the blocks guide](blocks-guide.md) and [concepts](concepts.md#readability-floors).
