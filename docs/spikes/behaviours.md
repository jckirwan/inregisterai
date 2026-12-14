# Spike: molecules as atoms plus behaviours

**Status:** Spike, not a decision. Branch `spike/behaviours`, never merged. 2026-12-14.
**Box:** Components: atoms, the block registry (a new kind, behaviours), compositions. Touches State (UI only) through `local` values.

## The question

Can a molecule be a composition of atoms plus **behaviours**, keep every accessibility guarantee of today's coded version, and stay reactive without React (custom elements, DOM events, small composition-scoped state with targeted updates)?

**Short answer: yes, for dialog and tabs.** In a real Chromium, in brands a, b and c, at 1440px and 320px, and hosted by plain DOM, React 19 and Vue 3, the composed dialog and tabs pass every check the coded ones pass, with zero axe violations. They differ from the coded ones in two places, both on purpose and both stricter or wider (Tab wraps inside the dialog; a press outside closes it). The hard parts are not the behaviours. They are the joins between a behaviour and the atom it sits on, and who owns a value that both the page and the composition can change.

## What was built

Everything is under `spike/behaviours/`. Nothing in `packages/` or `definition/` changed.

| Piece | File | Size |
|---|---|---|
| Signals: `signal`, `effect`, `untracked` | `src/signal.ts` | about 40 lines |
| Behaviour kind: the card shape and the attach API | `src/behaviour.ts` | |
| Four behaviour cards | `cards/dismiss.json`, `trap-focus.json`, `roving-focus.json`, `select-one.json` | |
| Four behaviours | `src/behaviours/*.ts` | 50 to 80 lines each |
| A surface atom: the browser's own `<dialog>`, no control, no words | `src/overlay-surface.ts` (`ir-x-overlay-surface`) | |
| The composition interpreter, as a custom element per card | `src/compose.ts` | about 280 lines |
| Dialog and tabs as compositions | `compositions/dialog.json`, `compositions/tabs.json` | |
| The check rules a composed molecule needs | `src/check.ts`, `test/check.test.ts` | |
| The browser run: coded beside composed, plain, React, Vue | `run.ts`, `src/entry.ts` | |
| Size | `size.ts` | |

Run it with `bun spike/behaviours/run.ts`, `bun spike/behaviours/size.ts` and `bun test spike/behaviours`.

### 1. A behaviour is its own kind

A card says what it is for, what it `reads`, what it `emits`, the ARIA it keeps true (and on what: `self`, `items`, `panels`, `outside`), the `keys` it takes, and what it `needs` beside it. The code attaches to one atom's element, draws nothing, holds no word, and sets no look. It gets `update(reads)` each time a value it reads changes, and raises events the composition answers.

It attaches to an atom with a `behaviours` list on the composition node:

```json
{
  "use": "x-overlay-surface",
  "props": { "labelledby": "@id.title" },
  "behaviours": [
    { "use": "dismiss", "with": { "active": "@local.open" } },
    { "use": "trap-focus", "with": { "active": "@local.open" } }
  ],
  "on": { "dismiss": [{ "set": { "local.open": false } }, { "raise": "close" }] }
}
```

**Two behaviours on one atom** combine like this, and the check holds it (IR145):

- They run in the order listed, for listeners and for updates. Order mattered once: `dismiss` must learn where focus was before `trap-focus` moves it into the dialog. `dismiss` now also follows the last focus outside the atom, so the order no longer changes the result, but a record should still say the list order is the run order.
- A key has one owner on an atom. A card's `keys` are compared; two that take the same key are refused.
- An ARIA attribute has one owner on an atom. `select-one` owns `role`, `aria-selected` and `aria-controls` on the items; `roving-focus` owns `tabindex` on the items. Two that both keep `items: tabindex` true are refused.
- Their events join the atom's own: the node's `on` answers `press` from the atom and `dismiss` or `move` from a behaviour the same way.

### 2. Local values and targeted updates

A composition card may declare `local` values. Each starts from a value and may `follow` a prop:

```json
"local": { "selected": { "follows": "@props.selected", "start": 1 } }
```

Binds read them as `@local.selected`, and `on` handlers set them: `{ "set": { "local.selected": "@event.index" } }`. A handler may set only a local value (IR304). `{ "raise": "change", "detail": { ... } }` hands an event to the page.

Every bound setting is one effect on one element. Choosing the second of the inner tabs inside an open composed dialog, while a text field beside them has focus and holds typed words, gave (real output):

```
"stillFocused": true, "value": "Ana", "sameField": true,
"effectsRun": 5, "nodesBefore": 34, "nodesAfter": 34,
"touchedOutsideTabs": [], "selected": "Second"
```

Five effects ran: the local that follows the prop, the two tab buttons' `emphasis`, `select-one` and `roving-focus`. No element in the dialog was made or removed. The four child-list changes are inside the two tab buttons: `ir-button` redraws its own label when its `emphasis` changes. Every attribute write was on the tabs (29 records, because `select-one` writes all its ARIA on each update even when a value has not changed; a cheap fix).

**What IR303 would become.** IR303 stays: a composition may not read shared `state.`. Its fix gains a second road: "or, if only this composition needs the value and nothing outside it reads it, declare it under `local`". A new binding rule (spiked as IR304) refuses a `local.` path the card does not declare, a `set` of anything that is not a local, and (not built) `local.` on a page, which has none. Local values are not state registry state: they have no owner name, no tier and no activation ([0023](../decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)). They live and die with one drawn instance. A record must say that, or a reader of 0012 will expect every value to have a registered owner.

### 3. The four behaviours

| Behaviour | Reads | Emits | Keeps true | Keys |
|---|---|---|---|---|
| `dismiss` | `active`, `outside` | `dismiss` with `reason` (`escape`, `outside`, `closed`) | focus returns to where it was | Escape |
| `trap-focus` | `active` | none | modal while active; the page behind inert; focus moves in | Tab, Shift+Tab |
| `roving-focus` | `current` | `move` with `index` | `tabindex` 0 on one item, -1 on the rest | arrows, Home, End |
| `select-one` | `selected`, `label`, `panels` | `select` with `index` | `tablist`, `tab`, `aria-selected`, `aria-controls`, `tabpanel`, `aria-labelledby`, `hidden` | none |

`trap-focus` wraps the platform: on the browser's own `<dialog>` it calls `showModal()`, so the browser makes the page inert and puts the dialog in the top layer. Elsewhere it marks the siblings of each parent `inert` and sets `aria-modal`. It also wraps Tab at the ends (see the results). `dismiss` holds the dialog's `cancel` so the composition decides, and also listens for `close`, so a close the browser makes anyway (a close button, a form, a second Escape with no press between) still reaches the composition and the local value stays true to what is shown.

### 4. Dialog and tabs as compositions

- **Dialog** (`compositions/dialog.json`): `x-overlay-surface` with `dismiss` and `trap-focus`, holding a `stack` with a `row` of `heading` (ref `title`) and `close-button` (ref `close`), the `body` outlet, and a `row` with the `footer` outlet. The surface is named by `@id.title`.
- **Tabs** (`compositions/tabs.json`): a `row` (ref `list`) with `select-one` and `roving-focus`, one `button` per page-given tab (`each` over the `tabs` slot), and one `stack` (ref `panel`) per tab holding what the page gave.
- **The close button is a plain atom the page sets directly.** A node with a `ref` exposes its atom's own settings to the page as `<ref>.<setting>`: the page writes `close.tap="roomy"` (in JSON, a `parts` map would read better). No `closetap`, no `passes`, no `passSetting`. The run shows the close button at the roomy step (56px) and the footer button at the brand's tap size (44px, 45px in brand b) in all three brands, in plain DOM, React and Vue. This would replace the per-control settings of [0052](../decisions/0052-a-block-passes-a-setting-to-a-control-it-draws.md), which needs a new record.

### 5. The a11y run, coded beside composed

`bun spike/behaviours/run.ts`, real output, brands a, b and c at 1440px and 320px ("all 6"). React and Vue host the composed versions; React and Vue own `open` and `selected` and hear `close` and `change`.

```
opens with Enter, modal               coded true | composed true | react true | vue true   (all 6)
focus moves inside                    coded true | composed true | react true | vue true   (all 6)
named by its title                    coded true | composed true | react true | vue true   (all 6)
Tab and Shift+Tab stay inside         coded "false (Tab->body, Shift+Tab->body)" | composed true | react true | vue true (all 6)
close button at roomy (page set it)   all four "true (56px, roomy 56)"                     (all 6)
footer button keeps brand tap         all four true (44px; 45px in brand b; tap 44)
Escape closes                         all four true                                         (all 6)
focus returns after Escape            all four true                                         (all 6)
close button closes, focus returns    all four true                                         (all 6)
press outside closes                  coded false | composed true | react true | vue true  (all 6)
page or host state followed           coded true | composed true | react "false" | vue "false" (closed, as expected)

tabs: roles, name, wiring             all four "true"                                       (all 6)
tabs: keys (selected/focused)         all four "ArrowRight:2/2 End:3/3 ArrowRight:1/1 ArrowLeft:3/3 Home:1/1"
tabs: Tab goes into the panel         all four true
tabs: rtl ArrowRight from first       all four 3
tabs: press chooses                   all four 3
tabs: host state followed             react "3" | vue "3"

axe violations (WCAG 2.2 AA tags), by kind, state, brand and width:
  none
Page errors: none
```

axe ran on the closed page, with each dialog open, and on each tabs set with each tab chosen (at 1440px; the first tab at 320px).

The two differences:

- **Tab wraps inside the composed dialog; it leaves the coded one.** The coded dialog relies on the browser's modal dialog, which lets Tab past the last control go to the browser's own controls (in headless Chromium, to `body`), then back. That is allowed by the HTML spec, and the existing gate does not test it. `trap-focus` wraps Tab and Shift+Tab at the ends, as the ARIA dialog pattern asks. Which one the product wants is a decision, not a bug in either.
- **A press outside closes the composed dialog.** The coded dialog stays open. `dismiss` takes `"outside": false` to keep it. A dialog "must be dealt with before going on", so the composed dialog should probably pass `false`, and a popover or a drawer `true`.

An earlier run showed colour contrast failures in open dialogs for every kind, coded included. That was the harness measuring during the dialog's fade-in; the run now waits for animations to end, as `tools/a11y/a11y.mjs` does.

**Not covered**, and needed before a decision: the full `bun run a11y` gate (every route, every language, bands, print, the `panels` section's scroll regions and fades, which belong to the coded dialog's extra settings); a screen reader pass; forced colours; reduced motion; the double-Escape path where Chromium will not let `cancel` be held.

### 6. Check rules a composed molecule needs

Built as real rules over a composition card, with the check's own `error()`, in `src/check.ts`. `bun test spike/behaviours`: 7 pass, 0 fail. The sample dialog and tabs pass; each rule fires on a broken copy.

| Code (proposed) | Area | Refuses | Fix it gives |
|---|---|---|---|
| IR143 | Structure | `trap-focus` with no way out: no `dismiss` on the same atom reading the same value whose event sets it false, and no event anywhere that sets it false | Add `dismiss` and answer it, or a close-button whose `on press` sets it false |
| IR144 | Structure | `select-one` whose `panels` is not the refs of an `each` over the same list as its controls | Draw controls and panels with `each` over the same list; `"panels": "@refs.panel"` |
| IR145 | Structure | Two behaviours on one atom that take the same key or keep the same ARIA attribute | Keep one, or move one to another atom |
| IR146 | Structure | A behaviour given a value its card does not read; an `on` for an event neither the atom nor its behaviours raise; an unknown behaviour | Name the reads or events the cards list |
| IR304 | Binding | A `set` of anything but a declared local; a read of an undeclared `local.` | Declare it under `local` |

Not built, and needed: a behaviour may attach only to an atom whose role it lists (`attachesTo`), so `select-one` cannot sit on a `heading`; a local that `follows` a prop and is set by the composition must raise an event so the page can follow it back; `@id.` and `@ref.` must name a ref in the same card; a part setting the page sets must be a setting on that atom's card and take its scale (IR105 and IR125 would do this for free if parts are read as settings of the atom).

## Size and speed

`bun spike/behaviours/size.ts`, real output:

```
base       11369 bytes minified,  4510 gzipped   (IrBlock, ids, register: shared by both)
coded      23979 bytes minified,  8433 gzipped   (dialog.ts + tabs.ts, with base)
composed   24802 bytes minified,  9331 gzipped   (signals, interpreter, 4 behaviours, surface atom, with base)
cards       2359 bytes minified,   915 gzipped   (the two composition cards)
```

Less the shared base: the coded pair is about 12.6 KB (3.9 KB gzipped); the composition runtime about 13.4 KB (4.8 KB gzipped), plus about 1.2 KB of card per molecule. The runtime is paid once. Each further composed molecule costs a card and, at most, a new behaviour, where a coded one costs a file of code. The runtime carries the four behaviour cards' words (about 2 KB) because the behaviours import them; a build would strip them.

Speed, 100 sets of three tabs in one page, one run on a loaded machine (treat as "not slower", not as a number):

```
{"coded":{"draw":114,"choose":115},"composed":{"draw":96,"choose":77}}
```

## What broke, and the hard problems

1. **A behaviour sets ARIA on a control the atom drew.** `role=tab` must be on the real `<button>` inside `ir-button`, not on the element. The spike finds it with `controlOf` after the atom is on the page. If an atom ever draws its control again (`IrBlock.inner` makes a new one when the atom holds more than one child, as when a disabled reason is added), the ARIA is gone with it. A record needs an atom contract: "the control I draw is the same element for my whole life", or atoms raise an event when they redraw so behaviours apply again.
2. **Atoms read their surroundings when they draw.** `ir-button` asks `closest('[role=menu],[role=tablist]')` to choose its look. In the composed tabs, the row becomes a `tablist` only when `select-one` attaches, after the buttons' first draw, so the first draw and later ones can differ. Behaviours that set roles should run before the atoms inside first draw, or atoms should not read roles they do not own.
3. **ARIA between atoms needs references.** The dialog is named by its heading; each tab controls its panel. Compositions had no way to say that. The spike adds `ref` on a node and three read roots: `@ref.x` (the element), `@refs.x` (every element of that name), `@id.x` (its id, made when needed). That is new grammar, and the check must hold it.
4. **Two owners of one value.** `local.open` follows `props.open`, and the composition also sets it. If a page sets `open` again to the value it already had, nothing happens, because the prop did not change. The coded dialog has the same rule (it raises `close`, and the page must set `open` back), so React and Vue hosts that listen to `close` behave, as the run shows. A page that never listens cannot open the dialog twice. The record must name the rule: a local that follows a prop is the composition's own until the prop changes, and the composition must raise an event whenever it changes a followed value.
5. **A slot with a list in it.** The composed tabs take one page element per tab, with its words in a `label` attribute, and read the list once. The coded tabs follow a framework that adds, removes and reorders disclosures later ([0022](../decisions/0022-blocks-and-frameworks-that-own-the-dom.md)). An `each` over a slot that follows the page is not built, and it is where React and Vue will fight the composition, because the composition moves what the framework put in the host.
6. **Parts open every setting.** `close.tap` works, but so would `close.emphasis`. Should a card list which settings of which part a page may set (`"parts": { "close": ["tap"] }`)? Without a list, a composition's look is open to every page; with one, it is `passes` again by another name.
7. **Escape and the platform.** Chromium does not always let a page hold `cancel` (a second Escape with no press between closes the dialog anyway). `dismiss` listens to `close` as well, so the local value follows, but that path was not driven in the run.
8. **Each behaviour writes all its ARIA on each update.** Correct, but noisy for observers and frameworks that watch attributes. Compare before writing.

## Open questions

- Which molecules stay coded? The coded dialog also scrolls its body as a named region, shows fades, sticks its top and footer, and resets tabs on open. Each is a behaviour or a look the spike did not build. A drawer, a menu, a combobox and a sortable list would test the kind harder than tabs did.
- Is the composition interpreter the page drawer? `render-page.ts` already draws compositions, with its own binding (`bind`, `dispatch`, regions). The spike uses its own signals and a custom element per card. One of the two must go: most likely `local` and behaviours move into `render-page.ts`, and a composition card can also be defined as an element for hosts that do not draw pages.
- Where do behaviours live in the definition (`definition/behaviours/*.json`), and does `find` list them beside blocks? They are not blocks, but a writer looks for them the same way.
- Server drawing: a composition drawn on the server has no behaviours until the page runs. The ARIA a behaviour keeps true (`role=tablist`, `hidden` panels) should be drawn by the server too, from the card, so a page before its script is right.
- Is wrapping Tab inside a dialog what the product wants, against the browser's own modal behaviour?
- Can a site register its own behaviour? By 0002 and 0034 it is owner code; the registry would hold the card only, as it does for coded blocks.

## The repository gates on this branch

Nothing in the product changed, so these show the spike broke nothing. Real output:

- `bun run check`: `Check passed: 0 errors, 0 warnings.`
- `bun run docs --check`: `All 4 reference pages in docs/reference/ are up to date.`
- `bun run typecheck`: exit 0. The spike's own: `tsc --noEmit -p spike/behaviours/tsconfig.json`, no errors.
- `bun test`: `2705 pass, 0 fail` across 164 files (the spike's 7 among them; one Postgres test skipped, no database).
- `bun run a11y` was not run: it audits the demo site, which this branch does not change, and the machine was shared with benchmarks. The spike's own browser run above is the a11y evidence for the composed versions.

## A proposed record outline

**0053. A molecule may be atoms plus behaviours, with values of its own**

- **Context.** Coded molecules carry their own focus and key handling, and each control they draw needs a setting passed to it (0052). The spike showed dialog and tabs made of atoms plus four behaviours pass the same checks in every brand and in React and Vue.
- **Decision.**
  - A new kind, `behaviour`: a card (purpose, reads, emits, ARIA it keeps true and where, keys, what it attaches to, what it needs) and web code that attaches to one atom and draws nothing, holds no word and sets no look.
  - A composition node may list `behaviours`. They run in list order; a key and an ARIA attribute have one owner per atom.
  - A composition card may declare `local` values, read as `local.`, set only by `on` handlers, never registered in the state registry. A local that follows a prop is the composition's own until the prop changes, and changing it raises an event.
  - A node may take a `ref`; `@ref.`, `@refs.` and `@id.` read it, for ARIA between atoms.
  - A page sets a ref'd atom's settings as parts, which replaces the per-control settings and `passes` of 0052.
  - Atoms keep the control they draw for their whole life, so a behaviour's ARIA stays on it.
  - The check: IR143 to IR146 and IR304 as spiked, plus `attachesTo` and part settings by scale.
  - The gate: the a11y run tests Tab wrapping and outside press for every overlay, coded or composed.
- **Consequences.** Fewer coded molecules; the coded dialog and tabs can be retired once the composed ones match their remaining settings. A composition runtime (about 5 KB gzipped) on every page that draws one. New grammar for writers and AI tools, held at the door.
- **Left open.** Lists in slots that follow a framework; server drawing of behaviour ARIA; site-owned behaviours.
